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
  'Access-Control-Expose-Headers': 'Authorization',
  'Access-Control-Allow-Credentials': 'true',
};

export async function OPTIONS() {
  console.log('[Analysis API] OPTIONS preflight request received');
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(request: Request) {
  // Log immediately - this should appear even if there's an error
  console.log('[Analysis API] ========== POST REQUEST START ==========');
  console.log('[Analysis API] Request received at:', new Date().toISOString());
  console.log('[Analysis API] Request URL:', request.url);
  console.log('[Analysis API] Request method:', request.method);
  
  try {
    
    // Debug: Log all headers to see what's being received
    // Use multiple methods to ensure we catch the header
    let authHeader: string | null = null;
    const allHeaders: Record<string, string> = {};
    
    try {
      // Method 1: Try iteration
      request.headers.forEach((value, key) => {
        const lowerKey = key.toLowerCase();
        allHeaders[key] = lowerKey === 'authorization' ? `${value.substring(0, 20)}...` : value;
        if (lowerKey === 'authorization') {
          authHeader = value;
        }
      });
      
      // Method 2: Try Array.from if iteration didn't work
      if (!authHeader) {
        const headerEntries = Array.from(request.headers.entries());
        for (const [key, value] of headerEntries) {
          if (key.toLowerCase() === 'authorization') {
            authHeader = value;
            break;
          }
        }
      }
      
      // Method 3: Try direct get with multiple case variations
      if (!authHeader) {
        authHeader = request.headers.get('authorization') 
          || request.headers.get('Authorization') 
          || request.headers.get('AUTHORIZATION')
          || request.headers.get('authorization')?.toString()
          || null;
      }
      
      console.log('[Analysis API] Received headers:', Object.keys(allHeaders));
      console.log('[Analysis API] Header count:', Object.keys(allHeaders).length);
      console.log('[Analysis API] Auth header found via iteration:', !!authHeader);
      
      if (authHeader) {
        console.log('[Analysis API] Auth header value (first 30 chars):', authHeader.substring(0, 30));
      } else {
        console.log('[Analysis API] No Authorization header found in any method');
        // Log all header names for debugging
        console.log('[Analysis API] All header names:', Array.from(request.headers.keys()));
      }
    } catch (headerError: any) {
      console.error('[Analysis API] Error reading headers:', headerError.message);
      // Fallback: try direct get
      authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || null;
    }
    
    let supabase;
    let user;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Bearer token authentication (works for both mobile and web)
      const token = authHeader.substring(7).trim();
      
      // Validate token is not undefined, null, or empty
      if (!token || token === 'undefined' || token === 'null' || token.length === 0) {
        console.error('[Analysis API] Invalid token detected:', token ? 'empty or invalid string' : 'missing');
        return NextResponse.json({ 
          error: 'Unauthorized',
          details: 'Invalid or missing authentication token' 
        }, { status: 401, headers: corsHeaders });
      }
      
      console.log('[Analysis API] Bearer token authentication - token length:', token.length);
      
      const { createClient: createSupabaseClient } = await import('@supabase/supabase-js');
      
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        console.error('[Analysis API] SUPABASE_SERVICE_ROLE_KEY is not set');
        return NextResponse.json({ error: 'Server configuration error' }, { status: 500, headers: corsHeaders });
      }
      
      const supabaseForAuth = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
      
      console.log('[Analysis API] Verifying token with service role key...');
      const { data: { user: tokenUser }, error: tokenError } = await supabaseForAuth.auth.getUser(token);
      
      if (tokenError) {
        console.error('[Analysis API] Token verification error:', {
          error: tokenError.message,
          code: tokenError.status,
          name: tokenError.name,
        });
        return NextResponse.json({ 
          error: 'Unauthorized',
          details: tokenError.message 
        }, { status: 401, headers: corsHeaders });
      }
      
      if (!tokenUser) {
        console.error('[Analysis API] Token verification returned no user');
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
      }
      
      console.log('[Analysis API] Bearer token verified successfully - user ID:', tokenUser.id);
      user = tokenUser;
      // Use service role client for database operations (same pattern as other API routes)
      supabase = supabaseForAuth;
    } else {
      // Web authentication - extract token directly from Cookie header
      // This bypasses Next.js 15 + Vercel serverless compatibility issues with cookies() function
      console.log('[Analysis API] Web authentication - extracting token from Cookie header');
      
      const cookieHeader = request.headers.get('cookie');
      
      // Fallback: Try using createClient() if no cookie header found
      if (!cookieHeader) {
        console.log('[Analysis API] No cookie header found, trying createClient() fallback');
        try {
          const serverSupabase = await createClient();
          const { data: { user: fallbackUser }, error: fallbackError } = await serverSupabase.auth.getUser();
          
          if (fallbackError) {
            console.error('[Analysis API] Fallback createClient() authentication error:', {
              error: fallbackError.message,
              code: fallbackError.status,
            });
            return NextResponse.json({ 
              error: 'Unauthorized',
              details: fallbackError.message 
            }, { status: 401, headers: corsHeaders });
          }
          
          if (!fallbackUser) {
            console.error('[Analysis API] Fallback createClient() returned no user');
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
          }
          
          console.log('[Analysis API] Fallback createClient() authentication successful - user ID:', fallbackUser.id);
          user = fallbackUser;
          
          // Use service role client for database operations
          if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
            console.error('[Analysis API] SUPABASE_SERVICE_ROLE_KEY is not set');
            return NextResponse.json({ error: 'Server configuration error' }, { status: 500, headers: corsHeaders });
          }
          
          const { createClient: createSupabaseClient } = await import('@supabase/supabase-js');
          supabase = createSupabaseClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
          );
        } catch (fallbackErr: any) {
          console.error('[Analysis API] Fallback createClient() failed:', fallbackErr);
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
        }
      } else {
        // Parse cookies to find Supabase auth token
        // Supabase uses cookie name pattern: sb-<project-ref>-auth-token
        const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
          const [name, ...valueParts] = cookie.trim().split('=');
          acc[name] = decodeURIComponent(valueParts.join('='));
          return acc;
        }, {} as Record<string, string>);

        // Find the Supabase auth token cookie
        const authCookieName = Object.keys(cookies).find(key => key.includes('sb-') && key.includes('-auth-token'));
        if (!authCookieName) {
          console.error('[Analysis API] No Supabase auth token cookie found');
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
        }

        // Parse the auth token cookie (it's a JSON string)
        let authToken: string | null = null;
        try {
          const authCookieValue = cookies[authCookieName];
          const authData = JSON.parse(authCookieValue);
          authToken = authData.access_token || null;
        } catch (parseError) {
          console.error('[Analysis API] Failed to parse auth token cookie:', parseError);
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
        }

        if (!authToken) {
          console.error('[Analysis API] No access token found in auth cookie');
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
        }

        // Create Supabase client with the extracted token
        const { createClient: createSupabaseClient } = await import('@supabase/supabase-js');
        const supabaseWithToken = createSupabaseClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          {
            global: {
              headers: {
                Authorization: `Bearer ${authToken}`,
              },
            },
          }
        );

        // Verify the token and get user
        const { data: { user: cookieUser }, error: cookieError } = await supabaseWithToken.auth.getUser(authToken);

        if (cookieError) {
          console.error('[Analysis API] Token verification error:', {
            error: cookieError.message,
            code: cookieError.status,
          });
          return NextResponse.json({ 
            error: 'Unauthorized',
            details: cookieError.message 
          }, { status: 401, headers: corsHeaders });
        }

        if (!cookieUser) {
          console.error('[Analysis API] No user found for token');
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
        }
        
        console.log('[Analysis API] Cookie authentication successful - user ID:', cookieUser.id);
        user = cookieUser;
        
        // Use service role client for database operations (same pattern as mobile auth)
        if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
          console.error('[Analysis API] SUPABASE_SERVICE_ROLE_KEY is not set');
          return NextResponse.json({ error: 'Server configuration error' }, { status: 500, headers: corsHeaders });
        }
        
        supabase = createSupabaseClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
      }
    }

    // Check analysis limit (use the authenticated supabase client)
    // Allow creating analysis even if limit is reached, but mark it as locked
    console.log('[Analysis API] Checking analysis limit for user:', user.id);
    const limitCheck = await enforceAnalysisLimit(user.id, supabase);
    console.log('[Analysis API] Limit check result:', {
      allowed: limitCheck.allowed,
      shouldLock: limitCheck.shouldLock,
      message: limitCheck.message,
    });
    const isLocked = limitCheck.shouldLock;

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

    // Validate number of photos (accept 1-3 photos)
    if (photosToProcess.length === 0) {
      return NextResponse.json({ error: 'At least one photo is required.' }, { status: 400, headers: corsHeaders });
    }
    if (photosToProcess.length > 3) {
      return NextResponse.json({ error: 'Maximum of 3 photos allowed per analysis.' }, { status: 400, headers: corsHeaders });
    }

    // Validate angles
    const validAngles = ['front', 'left', 'right', 'top', 'bottom'];
    for (const photo of photosToProcess) {
      if (!validAngles.includes(photo.angle)) {
        return NextResponse.json({ error: `Invalid angle: ${photo.angle}. Must be one of: ${validAngles.join(', ')}` }, { status: 400, headers: corsHeaders });
      }
    }
    
    console.log('[Analysis API] Processing', photosToProcess.length, 'photo(s) with angles:', photosToProcess.map(p => p.angle).join(', '));

    // Upload all images to Supabase Storage
    console.log('[Analysis API] Uploading', photosToProcess.length, 'photos to Supabase Storage');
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
    console.log('[Analysis API] Calling OpenAI Vision API with', imageContents.length, 'images');
    const completion = await openai.chat.completions.create({
      model: 'gpt-5-mini',
      messages: [
        {
          role: 'system',
          content: `You are an oral hygiene assistant. Analyze the provided images of teeth and provide a comprehensive assessment.

The user may provide 1, 2, or 3 images from different angles. Analyze whatever images are provided:
- If only 1 image: Analyze what you can see from that single angle (usually front view)
- If 2 images: Analyze both angles together (often front + one side view)
- If 3 images: Analyze all three angles together (often front + left + right views)

Different angles reveal different aspects:
- Front view: Overall smile, central teeth alignment, general appearance
- Side views (left/right): Back teeth, gum health on the sides, areas harder to see from front
- Top/bottom views: Upper and lower teeth surfaces and gum lines

Provide:
1. A numeric score from 0-100 based on visible oral hygiene from the provided angle(s) (tooth coloration, plaque, gum redness, surface staining, alignment, cleanliness)
2. A structured JSON response with:
   - score: number (0-100) - comprehensive score based on all provided images
   - what_looks_good: array of positive observations (mention which angle(s) showed these if multiple images)
   - needs_attention: array of areas that need improvement (note which angle(s) revealed these if multiple images)
   - concerns: array of any visible concerns that should be discussed with a dentist
   - recommendations: object with daily_routines (array) and weekly_routines (array) of non-medical suggestions

Remember: This is NOT medical advice. Be friendly, encouraging, and always recommend seeing a dentist for any concerns. Work with whatever images are provided - even a single front view can provide valuable insights.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Analyze the provided ${uploadedPhotos.length} image${uploadedPhotos.length > 1 ? 's' : ''} from ${uploadedPhotos.length === 1 ? 'the' : 'the following'} angle${uploadedPhotos.length > 1 ? 's' : ''}: ${uploadedPhotos.map(p => p.angle).join(', ')}. Provide a comprehensive oral hygiene assessment in the requested JSON format. ${uploadedPhotos.length > 1 ? 'Consider all angles together for the most accurate assessment.' : 'Analyze what you can see from this single angle.'}`,
            },
            ...imageContents,
          ],
        },
      ],
      response_format: { type: 'json_object' },
    });

    console.log('[Analysis API] OpenAI analysis completed');
    const analysisResult = JSON.parse(completion.choices[0].message.content || '{}');
    console.log('[Analysis API] Analysis score:', analysisResult.score);

    // Primary photo is the first one (usually front)
    const primaryPhoto = uploadedPhotos[0];

    // Store analysis in database
    console.log('[Analysis API] Storing analysis in database for user:', user.id);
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
      console.error('[Analysis API] Database error:', {
        error: dbError.message,
        code: dbError.code,
        details: dbError.details,
        hint: dbError.hint,
      });
      return NextResponse.json({ error: dbError.message }, { status: 500, headers: corsHeaders });
    }

    console.log('[Analysis API] Analysis created successfully - ID:', analysis.id);
    return NextResponse.json(analysis, { headers: corsHeaders });
  } catch (error: any) {
    console.error('[Analysis API] Unexpected error:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
    return NextResponse.json({ error: error.message || 'Analysis failed' }, { status: 500, headers: corsHeaders });
  }
}

