import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { openai } from '@/lib/openai/client';
import { enforceAnalysisLimit } from '@/lib/analysis/limits';
import { NextResponse } from 'next/server';

// CORS headers for development
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(request: Request) {
  try {
    // Check for Bearer token in Authorization header (for mobile app)
    const authHeader = request.headers.get('authorization');
    let supabase;
    let user;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Mobile app authentication - create client with token
      const token = authHeader.substring(7);
      const { createClient: createSupabaseClient } = await import('@supabase/supabase-js');
      const supabaseWithToken = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          global: {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        }
      );
      
      const { data: { user: tokenUser }, error: tokenError } = await supabaseWithToken.auth.getUser(token);
      if (tokenError || !tokenUser) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
      }
      user = tokenUser;
      supabase = supabaseWithToken;
    } else {
      // Web authentication - use server client with cookies
      supabase = await createClient();
      const {
        data: { user: cookieUser },
      } = await supabase.auth.getUser();

      if (!cookieUser) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
      }
      user = cookieUser;
    }

    // Check analysis limit (use the authenticated supabase client)
    // Allow creating analysis even if limit is reached, but mark it as locked
    const limitCheck = await enforceAnalysisLimit(user.id, supabase);
    const isLocked = !limitCheck.allowed;

    const body = await request.json();
    
    // Support both new multi-photo format and legacy single-photo format for backward compatibility
    const { photos_data, photo_data, photo_data_type = 'base64' } = body;
    
    // Determine if we're using new multi-photo format or legacy single-photo format
    const isMultiPhoto = Array.isArray(photos_data) && photos_data.length > 0;
    const isLegacySinglePhoto = photo_data && !isMultiPhoto;
    
    if (!isMultiPhoto && !isLegacySinglePhoto) {
      return NextResponse.json({ error: 'Missing photo data. Provide either photos_data array or photo_data.' }, { status: 400, headers: corsHeaders });
    }

    // Normalize to array format for processing
    let photosToProcess: Array<{photo_data: string, angle: string, photo_data_type: string}>;
    
    if (isMultiPhoto) {
      photosToProcess = photos_data;
    } else {
      // Legacy format: convert single photo to array format
      photosToProcess = [{ photo_data, angle: 'front', photo_data_type }];
    }

    // Validate angles
    const validAngles = ['front', 'left', 'right', 'top', 'bottom'];
    for (const photo of photosToProcess) {
      if (!validAngles.includes(photo.angle)) {
        return NextResponse.json({ error: `Invalid angle: ${photo.angle}. Must be one of: ${validAngles.join(', ')}` }, { status: 400, headers: corsHeaders });
      }
    }

    // Upload all images to Supabase Storage
    const adminSupabase = createAdminClient();
    const fileExt = 'jpg';
    const timestamp = Date.now();
    const uploadedPhotos: Array<{url: string, storage_path: string, angle: string}> = [];

    for (let i = 0; i < photosToProcess.length; i++) {
      const photo = photosToProcess[i];
      let base64Image: string;

      if (photo.photo_data_type === 'base64') {
        base64Image = photo.photo_data;
      } else {
        const buffer = Buffer.from(photo.photo_data, 'binary');
        base64Image = buffer.toString('base64');
      }

      const fileName = `${user.id}/${timestamp}-${i}-${photo.angle}.${fileExt}`;
      // Don't include bucket name in path - it's already specified in .from('user-photos')
      const filePath = fileName;
      const imageBuffer = Buffer.from(base64Image, 'base64');

      const { data: uploadData, error: uploadError } = await adminSupabase.storage
        .from('user-photos')
        .upload(filePath, imageBuffer, {
          cacheControl: '3600',
          upsert: false,
          contentType: 'image/jpeg',
        });

      if (uploadError) {
        return NextResponse.json({ error: `Upload failed for ${photo.angle} photo: ${uploadError.message}` }, { status: 500, headers: corsHeaders });
      }

      const { data: { publicUrl } } = adminSupabase.storage
        .from('user-photos')
        .getPublicUrl(filePath);

      // Store the full path for reference (with bucket name for storage operations)
      uploadedPhotos.push({
        url: publicUrl,
        storage_path: `user-photos/${filePath}`, // Full path for storage reference
        angle: photo.angle,
      });
    }

    // Prepare images for OpenAI Vision API
    const imageContents = uploadedPhotos
      .map(photo => {
        const photoData = photosToProcess.find(p => p.angle === photo.angle);
        if (!photoData) return null;
        
        let base64Image: string;
        if (photoData.photo_data_type === 'base64') {
          base64Image = photoData.photo_data;
        } else {
          const buffer = Buffer.from(photoData.photo_data, 'binary');
          base64Image = buffer.toString('base64');
        }
        
        return {
          type: 'image_url' as const,
          image_url: {
            url: `data:image/jpeg;base64,${base64Image}`,
          },
        };
      })
      .filter((item): item is { type: 'image_url'; image_url: { url: string } } => item !== null);

    // Call OpenAI Vision API with all photos
    const completion = await openai.chat.completions.create({
      model: 'gpt-5-mini',
      messages: [
        {
          role: 'system',
          content: `You are an oral hygiene assistant. Analyze the provided images of teeth from different angles (front, left, right, and optionally top/bottom views) and provide a comprehensive assessment.

Analyze all images together to get a complete picture of the user's oral hygiene. Different angles may reveal different aspects:
- Front view shows overall smile, central teeth alignment, and general appearance
- Side views (left/right) show back teeth, gum health on the sides, and areas that may be harder to see from the front
- Top/bottom views show upper and lower teeth surfaces and gum lines

Provide:
1. A numeric score from 0-100 based on visible oral hygiene across ALL angles (tooth coloration, plaque, gum redness, surface staining, alignment, cleanliness)
2. A structured JSON response with:
   - score: number (0-100) - comprehensive score considering all angles
   - what_looks_good: array of positive observations (mention which angles showed these if relevant)
   - needs_attention: array of areas that need improvement (note which angles revealed these concerns if applicable)
   - concerns: array of any visible concerns that should be discussed with a dentist
   - recommendations: object with daily_routines (array) and weekly_routines (array) of non-medical suggestions

Remember: This is NOT medical advice. Be friendly, encouraging, and always recommend seeing a dentist for any concerns.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Analyze these ${uploadedPhotos.length} images from different angles (${uploadedPhotos.map(p => p.angle).join(', ')}) and provide a comprehensive oral hygiene assessment in the requested JSON format. Consider all angles together for the most accurate assessment.`,
            },
            ...imageContents,
          ],
        },
      ],
      response_format: { type: 'json_object' },
    });

    const analysisResult = JSON.parse(completion.choices[0].message.content || '{}');

    // Primary photo is the first one (usually front)
    const primaryPhoto = uploadedPhotos[0];

    // Store analysis in database
    const { data: analysis, error: dbError } = await supabase
      .from('analyses')
      .insert({
        user_id: user.id,
        // Keep photo_url and photo_storage_path for backward compatibility (use first photo)
        photo_url: primaryPhoto.url,
        photo_storage_path: primaryPhoto.storage_path,
        // Store all photos in new photos array
        photos: uploadedPhotos,
        score: analysisResult.score || 0,
        summary: {
          what_looks_good: analysisResult.what_looks_good || [],
          needs_attention: analysisResult.needs_attention || [],
          concerns: analysisResult.concerns || [],
        },
        recommendations: {
          daily_routines: analysisResult.recommendations?.daily_routines || [],
          weekly_routines: analysisResult.recommendations?.weekly_routines || [],
        },
        // Mark as locked if limit was reached
        is_locked: isLocked,
      })
      .select()
      .single();

    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 500, headers: corsHeaders });
    }

    return NextResponse.json(analysis, { headers: corsHeaders });
  } catch (error: any) {
    console.error('Analysis error:', error);
    return NextResponse.json({ error: error.message || 'Analysis failed' }, { status: 500, headers: corsHeaders });
  }
}

