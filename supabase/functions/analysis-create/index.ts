// Analysis Create Edge Function
// Migrated from: web/app/api/analyses/create/route.ts
// Runtime: Deno (Supabase Edge Functions)
// Purpose: Process smile photos with OpenAI Vision API, return immediately with async processing

import { corsHeaders } from '../_shared/cors.ts';
import { createSupabaseClient, createServiceClient } from '../_shared/supabase.ts';
import { createErrorResponse, handleError } from '../_shared/errors.ts';
import OpenAI from 'jsr:@openai/openai';
import { deadline } from 'jsr:@std/async/deadline';

const openai = new OpenAI({
  apiKey: Deno.env.get('OPENAI_API_KEY'),
});

interface PhotoData {
  storage_path: string;
  angle: string;
}

interface AnalysisRequest {
  photos_data: PhotoData[];
}

interface CategoryResult {
  id: string;           // e.g., "tooth_whiteness"
  name: string;         // e.g., "Tooth Whiteness"
  score: number;        // 1-100
  tips: string[];       // 2-3 actionable tips
}

interface AnalysisResult {
  score: number;
  what_looks_good: string[];
  needs_attention: string[];
  concerns: string[];
  recommendations: {
    daily_routines: string[];
    weekly_routines: string[];
  };
  categories: CategoryResult[];
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Only accept POST requests
    if (req.method !== 'POST') {
      return createErrorResponse('Method not allowed', 405);
    }

    // Create authenticated Supabase client
    const supabase = createSupabaseClient(req);

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return createErrorResponse('Unauthorized', 401);
    }

    // Parse request body
    const body: AnalysisRequest = await req.json();
    const { photos_data } = body;

    // Validate photos_data
    if (!photos_data || !Array.isArray(photos_data) || photos_data.length === 0) {
      return createErrorResponse('At least one photo is required', 400);
    }

    if (photos_data.length > 3) {
      return createErrorResponse('Maximum of 3 photos allowed per analysis', 400);
    }

    // Validate angles
    const validAngles = ['front', 'left', 'right', 'top', 'bottom'];
    for (const photo of photos_data) {
      if (!photo.storage_path || !photo.angle) {
        return createErrorResponse('Each photo must have storage_path and angle', 400);
      }
      if (!validAngles.includes(photo.angle)) {
        return createErrorResponse(
          `Invalid angle: ${photo.angle}. Must be one of: ${validAngles.join(', ')}`,
          400
        );
      }
    }

    // Create service client for database operations (bypasses RLS)
    const adminSupabase = createServiceClient();

    // Check analysis limits by querying subscriptions
    const { data: subscription } = await adminSupabase
      .from('subscriptions')
      .select('tier, analyses_count, analyses_limit')
      .eq('user_id', user.id)
      .single();

    const isLocked = subscription && subscription.analyses_count >= subscription.analyses_limit;

    // Primary photo is the first one (usually front)
    const primaryPhoto = photos_data[0];

    // Create analysis record early with processing status
    console.log('[Analysis Create] Creating analysis record for user:', user.id);
    const { data: analysisRecord, error: createError } = await adminSupabase
      .from('analyses')
      .insert({
        user_id: user.id,
        photo_url: primaryPhoto.storage_path, // Will be replaced with public URL in background
        photo_storage_path: primaryPhoto.storage_path,
        photos: photos_data.map(p => ({
          url: p.storage_path, // Will be replaced with public URL in background
          storage_path: p.storage_path,
          angle: p.angle,
        })),
        score: 0, // Placeholder, will be updated
        summary: { what_looks_good: [], needs_attention: [], concerns: [] },
        recommendations: { daily_routines: [], weekly_routines: [] },
        is_locked: isLocked || false,
        status: 'processing',
        processing_stage: 'uploading',
      })
      .select()
      .single();

    if (createError) {
      console.error('[Analysis Create] Failed to create analysis:', createError);
      return createErrorResponse(createError.message, 500);
    }

    const analysisId = analysisRecord.id;
    console.log('[Analysis Create] Analysis record created with ID:', analysisId);

    // Process analysis in background - NO AWAIT!
    EdgeRuntime.waitUntil(
      processAnalysis(analysisId, photos_data, adminSupabase)
    );

    // Return immediately with processing status
    return new Response(
      JSON.stringify(analysisRecord),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('[Analysis Create] Unexpected error:', error);
    const message = handleError(error);
    return createErrorResponse(message, 500);
  }
});

/**
 * Process analysis in background with OpenAI Vision API
 * Updates database with results or error status
 */
async function processAnalysis(
  analysisId: string,
  photos: PhotoData[],
  supabase: any
) {
  try {
    console.log(`[Analysis Create] Starting background processing for analysis ${analysisId}`);

    // Download images from storage and convert to base64
    const imageData: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
    const publicUrls: Array<{ angle: string; url: string }> = [];

    for (const photo of photos) {
      // Remove 'user-photos/' prefix if present
      const cleanPath = photo.storage_path.replace(/^user-photos\//, '');

      console.log(`[Analysis Create] Downloading ${photo.angle} photo:`, cleanPath);

      const { data: fileData, error: downloadError } = await supabase.storage
        .from('user-photos')
        .download(cleanPath);

      if (downloadError) {
        console.error(`[Analysis Create] Download error for ${photo.angle}:`, downloadError);
        throw new Error(`Failed to download ${photo.angle} photo: ${downloadError.message}`);
      }

      // Convert blob to base64
      const arrayBuffer = await fileData.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      const base64Image = btoa(String.fromCharCode(...uint8Array));

      imageData.push({
        type: 'image_url',
        image_url: {
          url: `data:image/jpeg;base64,${base64Image}`,
        },
      });

      // Get public URL for storage
      const { data: { publicUrl } } = supabase.storage
        .from('user-photos')
        .getPublicUrl(cleanPath);

      publicUrls.push({ angle: photo.angle, url: publicUrl });
    }

    // Update to analyzing stage
    console.log(`[Analysis Create] Updating status to 'analyzing' for ${analysisId}`);
    await supabase
      .from('analyses')
      .update({ processing_stage: 'analyzing' })
      .eq('id', analysisId);

    // Call OpenAI Vision API with timeout protection
    console.log(`[Analysis Create] Calling OpenAI Vision API for ${analysisId}`);
    const completion = await deadline(
      openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are an oral hygiene assistant. Analyze the provided images of teeth and provide a detailed, comprehensive assessment.

The user may provide 1, 2, or 3 images from different angles. Analyze whatever images are provided:
- If only 1 image: Analyze what you can see from that single angle (usually front view)
- If 2 images: Analyze both angles together (often front + one side view)
- If 3 images: Analyze all three angles together (often front + left + right views)

Different angles reveal different aspects:
- Front view: Overall smile, central teeth alignment, general appearance
- Side views (left/right): Back teeth, gum health on the sides, areas harder to see from front
- Top/bottom views: Upper and lower teeth surfaces and gum lines

Provide:
1. A numeric score from 1-100 based on visible oral hygiene from the provided angle(s) (tooth coloration, plaque, gum redness, surface staining, alignment, cleanliness).

   CRITICAL SCORING REQUIREMENTS:
   - The score MUST be a whole number from 1-100
   - The score MUST end in one of these digits: 1, 2, 3, 4, 6, 7, 8, or 9
   - The score MUST NOT end in 0 or 5 (e.g., DO NOT use 70, 75, 80, 85, 90, 95, 100)
   - Valid ending digits: 1, 2, 3, 4, 6, 7, 8, 9
   - Examples of CORRECT scores: 73, 84, 67, 92, 58, 41, 26, 89, 34, 76, 12, 23, 44, 56, 68, 79, 81, 93, 97, 99
   - Examples of INCORRECT scores: 70, 75, 80, 85, 90, 95, 100, 65, 60, 55, 50
   - If you calculate a score that would naturally end in 0 or 5, adjust it to end in 1, 2, 3, 4, 6, 7, 8, or 9 instead

2. A structured JSON response with:
   - score: number (1-100, whole number ending in 1, 2, 3, 4, 6, 7, 8, or 9)
   - what_looks_good: array of detailed positive observations
   - needs_attention: array of detailed areas that need improvement
   - concerns: array of any visible concerns that should be discussed with a dentist
   - recommendations: object with daily_routines (array) and weekly_routines (array)
   - categories: array of CategoryResult objects (see below)

Additionally, provide a breakdown across these 7 oral hygiene categories:
- tooth_whiteness: Tooth Whiteness - brightness, staining, discoloration
- gum_health: Gum Health - pink/red color, inflammation, recession
- alignment: Alignment - teeth straightness, spacing, crowding
- cleanliness: Cleanliness - visible plaque, tartar, food debris
- breath_freshness: Breath Freshness - inferred from visible factors (tongue coating, gum health)
- enamel_condition: Enamel Condition - chips, cracks, wear patterns, erosion
- overall_hygiene: Overall Hygiene - combined assessment of care routine effectiveness

For each category, provide:
- id: The category key (e.g., "tooth_whiteness")
- name: Display name (e.g., "Tooth Whiteness")
- score: Category-specific score 1-100 (same scoring rules as overall score - no 0 or 5 endings)
- tips: Array of 2-3 specific, actionable improvement tips for THIS category

Tip format requirements:
- Each tip must start with an action verb (e.g., "Brush", "Use", "Avoid", "Try")
- Include specific details (e.g., "for 30 seconds", "twice daily", "using circular motions")
- Keep each tip under 50 words
- Make tips specific to what you observed, not generic advice

Example tip: "Brush your back molars for 30 seconds per side using gentle circular motions - these areas show more plaque buildup than front teeth."

Be thorough and detailed in your observations. Provide specific, actionable feedback. This is NOT medical advice. Be friendly, encouraging, and always recommend seeing a dentist for any concerns.`,
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Analyze the provided ${photos.length} image${photos.length > 1 ? 's' : ''} from the following angle${photos.length > 1 ? 's' : ''}: ${photos.map(p => p.angle).join(', ')}. Provide a detailed, comprehensive oral hygiene assessment in the requested JSON format.`,
              },
              ...imageData,
            ],
          },
        ],
        response_format: { type: 'json_object' },
      }),
      60_000 // 60 second timeout
    );

    console.log(`[Analysis Create] OpenAI analysis completed for ${analysisId}`);
    const result: AnalysisResult = JSON.parse(completion.choices[0].message.content || '{}');

    // Update to generating_recommendations stage
    console.log(`[Analysis Create] Updating status to 'generating_recommendations' for ${analysisId}`);
    await supabase
      .from('analyses')
      .update({ processing_stage: 'generating_recommendations' })
      .eq('id', analysisId);

    // Ensure score is a whole number between 1-100 and doesn't end in 0 or 5
    let finalScore = Math.round(result.score || 0);
    console.log(`[Analysis Create] Raw AI score: ${result.score}, After rounding: ${finalScore}`);

    // Clamp to valid range 1-100
    finalScore = Math.max(1, Math.min(100, finalScore));

    // Valid ending digits: 1, 2, 3, 4, 6, 7, 8, 9 (NOT 0 or 5)
    const validEndings = [1, 2, 3, 4, 6, 7, 8, 9];
    const lastDigit = finalScore % 10;

    // If score ends in 0 or 5, adjust it to end in a valid digit
    if (lastDigit === 0 || lastDigit === 5) {
      console.log(`[Analysis Create] Score ${finalScore} ends in ${lastDigit} - adjusting...`);

      const baseScore = Math.floor(finalScore / 10) * 10;

      // Special cases
      if (finalScore === 100) {
        // 100 -> 96-99
        finalScore = 100 - (Math.floor(Math.random() * 4) + 1);
      } else if (finalScore === 0 || finalScore === 5) {
        // 0 or 5 -> 1-4 or 6-9
        const offset = Math.floor(Math.random() * 4) + 1;
        finalScore = finalScore === 0 ? offset : 5 + offset;
      } else {
        // For all other scores ending in 0 or 5
        const randomValidEnding = validEndings[Math.floor(Math.random() * validEndings.length)];
        const candidateScore = baseScore + randomValidEnding;

        // Ensure we stay in bounds (1-100)
        if (candidateScore > 100) {
          finalScore = 100 - (Math.floor(Math.random() * 4) + 1);
        } else if (candidateScore < 1) {
          finalScore = Math.floor(Math.random() * 4) + 1;
        } else {
          finalScore = candidateScore;
        }
      }

      console.log(`[Analysis Create] Adjusted score to: ${finalScore}`);
    }

    // Final validation: ensure the score ends in a valid digit
    const finalLastDigit = finalScore % 10;
    if (finalLastDigit === 0 || finalLastDigit === 5) {
      console.warn(`[Analysis Create] WARNING: Score ${finalScore} still ends in ${finalLastDigit} - forcing adjustment`);
      // Force adjustment as safety net
      const baseScore = Math.floor(finalScore / 10) * 10;
      const randomValidEnding = validEndings[Math.floor(Math.random() * validEndings.length)];
      finalScore = Math.max(1, Math.min(100, baseScore + randomValidEnding));
      console.log(`[Analysis Create] Forced adjustment to: ${finalScore}`);
    }

    console.log(`[Analysis Create] Final adjusted score: ${finalScore} (ends in ${finalScore % 10})`);

    // Validate and adjust category scores (same rules as overall score)
    const categories = (result.categories || []).map((category: CategoryResult) => {
      let categoryScore = Math.round(category.score || 0);
      categoryScore = Math.max(1, Math.min(100, categoryScore));

      const lastDigit = categoryScore % 10;
      if (lastDigit === 0 || lastDigit === 5) {
        console.log(`[Analysis Create] Category ${category.id} score ${categoryScore} ends in ${lastDigit} - adjusting...`);

        const baseScore = Math.floor(categoryScore / 10) * 10;

        if (categoryScore === 100) {
          categoryScore = 100 - (Math.floor(Math.random() * 4) + 1);
        } else if (categoryScore === 0 || categoryScore === 5) {
          const offset = Math.floor(Math.random() * 4) + 1;
          categoryScore = categoryScore === 0 ? offset : 5 + offset;
        } else {
          const randomValidEnding = validEndings[Math.floor(Math.random() * validEndings.length)];
          const candidateScore = baseScore + randomValidEnding;

          if (candidateScore > 100) {
            categoryScore = 100 - (Math.floor(Math.random() * 4) + 1);
          } else if (candidateScore < 1) {
            categoryScore = Math.floor(Math.random() * 4) + 1;
          } else {
            categoryScore = candidateScore;
          }
        }

        console.log(`[Analysis Create] Adjusted category ${category.id} score to: ${categoryScore}`);
      }

      return {
        ...category,
        score: categoryScore,
      };
    });

    console.log(`[Analysis Create] Validated ${categories.length} category scores`);

    // Update photos array with public URLs
    const photosWithUrls = photos.map((photo, index) => ({
      url: publicUrls[index].url,
      storage_path: photo.storage_path,
      angle: photo.angle,
    }));

    // Update analysis with results
    console.log(`[Analysis Create] Updating analysis with results for ${analysisId}`);
    const { error: updateError } = await supabase
      .from('analyses')
      .update({
        photo_url: publicUrls[0].url, // Update primary photo with public URL
        photos: photosWithUrls,
        score: finalScore,
        summary: {
          what_looks_good: result.what_looks_good || [],
          needs_attention: result.needs_attention || [],
          concerns: result.concerns || [],
        },
        recommendations: {
          daily_routines: result.recommendations?.daily_routines || [],
          weekly_routines: result.recommendations?.weekly_routines || [],
        },
        categories: categories,
        status: 'completed',
        processing_stage: 'completed',
      })
      .eq('id', analysisId);

    if (updateError) {
      console.error(`[Analysis Create] Database error updating analysis ${analysisId}:`, updateError);
      throw new Error(`Database error: ${updateError.message}`);
    }

    console.log(`[Analysis Create] Analysis completed successfully - ID: ${analysisId}, Score: ${finalScore}`);
  } catch (error) {
    console.error(`[Analysis Create] Error processing analysis ${analysisId}:`, error);

    // Mark analysis as failed with error message
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    try {
      await supabase
        .from('analyses')
        .update({
          status: 'failed',
          error_message: `Analysis processing failed: ${errorMessage}`,
        })
        .eq('id', analysisId);
      console.log(`[Analysis Create] Marked analysis ${analysisId} as failed`);
    } catch (updateError) {
      console.error(`[Analysis Create] Failed to mark analysis ${analysisId} as failed:`, updateError);
    }
  }
}

// Catch unhandled promise rejections in background processing
addEventListener('unhandledrejection', (event) => {
  console.error('[Analysis Create] Unhandled rejection:', event.reason);
  event.preventDefault();
});
