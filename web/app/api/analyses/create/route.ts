import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { openai } from '@/lib/openai/client';
import { enforceAnalysisLimit } from '@/lib/analysis/limits';
import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';

// Try to import after() - available in Next.js 15.1+
// Use type assertion to make it optional if not available in this Next.js version
import * as nextServer from 'next/server';
const after = (nextServer as any).after as ((fn: () => Promise<any>) => void) | undefined;

// Configure runtime and max duration for Vercel
export const runtime = 'nodejs';
export const maxDuration = 60; // 60 seconds for OpenAI processing

// Route segment config - ensure this route is accessible
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// CORS headers - allow all origins for mobile app
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept',
  'Access-Control-Expose-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Max-Age': '86400', // 24 hours
};

export async function OPTIONS(request: Request) {
  console.log('[Analysis API] ========== OPTIONS PREFLIGHT REQUEST ==========');
  console.log('[Analysis API] OPTIONS request received at:', new Date().toISOString());
  console.log('[Analysis API] Request URL:', request.url);
  console.log('[Analysis API] Origin:', request.headers.get('origin'));
  console.log('[Analysis API] Access-Control-Request-Method:', request.headers.get('access-control-request-method'));
  console.log('[Analysis API] Access-Control-Request-Headers:', request.headers.get('access-control-request-headers'));
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(request: Request) {
  // Log immediately - this should appear even if there's an error
  console.log('[Analysis API] ========== POST REQUEST START ==========');
  console.log('[Analysis API] Request received at:', new Date().toISOString());
  console.log('[Analysis API] Request URL:', request.url);
  console.log('[Analysis API] Request method:', request.method);
  console.log('[Analysis API] Origin:', request.headers.get('origin'));
  console.log('[Analysis API] Referer:', request.headers.get('referer'));
  console.log('[Analysis API] Request body used:', request.bodyUsed);
  console.log('[Analysis API] Content-Type:', request.headers.get('content-type'));
  console.log('[Analysis API] Content-Length:', request.headers.get('content-length'));
  console.log('[Analysis API] User-Agent:', request.headers.get('user-agent'));
  
  // Declare variables outside try block so they're accessible in catch block
  let supabase: any;
  let user: any;
  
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

    // Log request body size before parsing (if available)
    const contentLength = request.headers.get('content-length');
    if (contentLength) {
      const sizeMB = parseInt(contentLength) / (1024 * 1024);
      console.log('[Analysis API] Request body size:', sizeMB.toFixed(2), 'MB');
      if (sizeMB > 4.5) {
        console.warn('[Analysis API] WARNING: Request body exceeds Vercel 4.5MB limit!');
      }
    }

    // Parse request body with error handling
    let body: any;
    try {
      body = await request.json();
      console.log('[Analysis API] Request body parsed successfully');
    } catch (parseError: any) {
      console.error('[Analysis API] Failed to parse request body:', {
        error: parseError.message,
        name: parseError.name,
      });
      // Check if it's a body size issue
      if (parseError.message?.includes('too large') || parseError.message?.includes('size')) {
        return NextResponse.json({ 
          error: 'Request body too large. Please reduce image size or send fewer photos.',
          details: 'Maximum request size is 4.5MB. Consider compressing images before sending.'
        }, { status: 413, headers: corsHeaders });
      }
      return NextResponse.json({ 
        error: 'Invalid request body',
        details: parseError.message 
      }, { status: 400, headers: corsHeaders });
    }
    
    // Support both new storage_path format and legacy base64 format for backward compatibility
    const { photos_data, photo_data, photo_data_type = 'base64' } = body;
    
    // Determine if we're using new multi-photo format or legacy single-photo format
    const isMultiPhoto = Array.isArray(photos_data) && photos_data.length > 0;
    const isLegacySinglePhoto = photo_data && !isMultiPhoto;
    
    if (!isMultiPhoto && !isLegacySinglePhoto) {
      return NextResponse.json({ error: 'Missing photo data. Provide either photos_data array or photo_data.' }, { status: 400, headers: corsHeaders });
    }

    // Check if new format (storage_path) or legacy format (base64)
    const isStoragePathFormat = isMultiPhoto && photos_data[0]?.storage_path;
    
    console.log('[Analysis API] Format detection:', {
      isMultiPhoto,
      isStoragePathFormat,
      firstPhoto: photos_data[0] ? { hasStoragePath: !!photos_data[0].storage_path, keys: Object.keys(photos_data[0]) } : null,
    });
    
    const adminSupabase = createAdminClient();
    let uploadedPhotos: Array<{url: string, storage_path: string, angle: string, base64Data: string}> = [];

    if (isStoragePathFormat) {
      // NEW FORMAT: Photos already uploaded to storage, just download and process
      console.log('[Analysis API] Processing', photos_data.length, 'photo(s) from storage paths');
      console.log('[Analysis API] Storage paths:', photos_data.map(p => ({ path: p.storage_path, angle: p.angle })));
      
      // Validate number of photos (accept 1-3 photos)
      if (photos_data.length === 0) {
        return NextResponse.json({ error: 'At least one photo is required.' }, { status: 400, headers: corsHeaders });
      }
      if (photos_data.length > 3) {
        return NextResponse.json({ error: 'Maximum of 3 photos allowed per analysis.' }, { status: 400, headers: corsHeaders });
      }

      // Validate angles
      const validAngles = ['front', 'left', 'right', 'top', 'bottom'];
      for (const photo of photos_data) {
        if (!photo.storage_path || !photo.angle) {
          return NextResponse.json({ error: 'Each photo must have storage_path and angle.' }, { status: 400, headers: corsHeaders });
        }
        if (!validAngles.includes(photo.angle)) {
          return NextResponse.json({ error: `Invalid angle: ${photo.angle}. Must be one of: ${validAngles.join(', ')}` }, { status: 400, headers: corsHeaders });
        }
      }

      // Download images from storage and convert to base64 for OpenAI
      for (const photo of photos_data) {
        // Remove 'user-photos/' prefix if present
        const cleanPath = photo.storage_path.replace(/^user-photos\//, '');
        
        console.log(`[Analysis API] Downloading ${photo.angle} photo from storage:`, {
          originalPath: photo.storage_path,
          cleanPath,
          userId: user.id,
        });
        
        const { data: fileData, error: downloadError } = await adminSupabase.storage
          .from('user-photos')
          .download(cleanPath);

        if (downloadError) {
          console.error(`[Analysis API] Download error for ${photo.angle}:`, {
            error: downloadError.message,
            name: downloadError.name,
            path: cleanPath,
            originalPath: photo.storage_path,
          });
          return NextResponse.json({ 
            error: `Failed to download ${photo.angle} photo: ${downloadError.message}`,
            details: downloadError.message,
            path: cleanPath,
          }, { status: 500, headers: corsHeaders });
        }

        // Convert blob to base64
        const arrayBuffer = await fileData.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const base64Image = buffer.toString('base64');

        // Get public URL
        const { data: { publicUrl } } = adminSupabase.storage
          .from('user-photos')
          .getPublicUrl(cleanPath);

        uploadedPhotos.push({
          url: publicUrl,
          storage_path: photo.storage_path,
          angle: photo.angle,
          base64Data: base64Image,
        });
      }
    } else {
      // LEGACY FORMAT: Base64 data, upload to storage first
      console.log('[Analysis API] Processing legacy base64 format, uploading to storage');
      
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

      // Upload all images to Supabase Storage
      const fileExt = 'jpg';
      const timestamp = Date.now();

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

        uploadedPhotos.push({
          url: publicUrl,
          storage_path: `user-photos/${filePath}`,
          angle: photo.angle,
          base64Data: base64Image,
        });
      }
    }

    console.log('[Analysis API] Processing', uploadedPhotos.length, 'photo(s) with angles:', uploadedPhotos.map(p => p.angle).join(', '));

    // Primary photo is the first one (usually front)
    const primaryPhoto = uploadedPhotos[0];
    // Remove base64Data before storing (only needed for OpenAI processing)
    const photosForDb = uploadedPhotos.map(({ base64Data, ...photo }) => photo);

    // Create analysis record early with processing status
    console.log('[Analysis API] Creating analysis record with processing status');
    const { data: analysisRecord, error: createError } = await supabase
      .from('analyses')
      .insert({
        user_id: user.id,
        photo_url: primaryPhoto.url,
        photo_storage_path: primaryPhoto.storage_path,
        photos: photosForDb,
        score: 0, // Placeholder, will be updated
        summary: { what_looks_good: [], needs_attention: [], concerns: [] }, // Placeholder
        recommendations: { daily_routines: [], weekly_routines: [] }, // Placeholder
        is_locked: isLocked,
        status: 'processing',
        processing_stage: 'uploading',
      })
      .select()
      .single();

    if (createError) {
      console.error('[Analysis API] Failed to create analysis record:', createError);
      return NextResponse.json({ error: createError.message }, { status: 500, headers: corsHeaders });
    }

    const analysisId = analysisRecord.id;
    console.log('[Analysis API] Analysis record created with ID:', analysisId);

    // Return the analysis immediately so the client can show loading screen
    // Process the analysis asynchronously in the background using Vercel's waitUntil API
    // This keeps the function alive after the response is sent
    // Capture variables needed for background processing
    const backgroundSupabase = supabase;
    const backgroundUploadedPhotos = uploadedPhotos;
    
    // Create the background processing promise (execute immediately to get the promise)
    const backgroundProcessing = (async () => {
      try {
        console.log(`[Analysis API] Starting background processing for analysis ID: ${analysisId}`);
        
        // Validate data before background processing
        if (!backgroundUploadedPhotos || backgroundUploadedPhotos.length === 0) {
          console.error(`[Analysis API] No photos to process for analysis ID: ${analysisId}`);
          await backgroundSupabase.from('analyses').update({ 
            status: 'failed',
            error_message: 'No photos provided for analysis'
          }).eq('id', analysisId);
          return;
        }
        
        // Validate base64 data exists
        const missingData = backgroundUploadedPhotos.filter(p => !p.base64Data);
        if (missingData.length > 0) {
          console.error(`[Analysis API] Missing base64 data for analysis ID: ${analysisId}, photos:`, missingData.map(p => p.angle));
          await backgroundSupabase.from('analyses').update({ 
            status: 'failed',
            error_message: `Missing image data for ${missingData.length} photo(s): ${missingData.map(p => p.angle).join(', ')}`
          }).eq('id', analysisId);
          return;
        }

        console.log(`[Analysis API] Processing ${backgroundUploadedPhotos.length} photo(s) for analysis ID: ${analysisId}, angles: ${backgroundUploadedPhotos.map(p => p.angle).join(', ')}`);

        // Update status to analyzing
        console.log(`[Analysis API] Updating status to 'analyzing' for analysis ID: ${analysisId}`);
        const { error: updateError } = await backgroundSupabase
          .from('analyses')
          .update({ processing_stage: 'analyzing' })
          .eq('id', analysisId);
        
        if (updateError) {
          console.error(`[Analysis API] Failed to update status to analyzing for analysis ID: ${analysisId}:`, updateError);
          throw new Error(`Failed to update status: ${updateError.message}`);
        }
        console.log(`[Analysis API] Status updated to 'analyzing' successfully for analysis ID: ${analysisId}`);

        // Prepare images for OpenAI Vision API
        const imageContents = backgroundUploadedPhotos.map(photo => ({
          type: 'image_url' as const,
          image_url: {
            url: `data:image/jpeg;base64,${photo.base64Data}`,
          },
        }));

        // Call OpenAI Vision API with all photos
        console.log(`[Analysis API] Calling OpenAI Vision API for analysis ID: ${analysisId} with ${imageContents.length} image(s)`);
        console.log(`[Analysis API] Image data preview for analysis ID ${analysisId}:`, {
          imageCount: imageContents.length,
          firstImageUrlLength: imageContents[0]?.image_url?.url?.length || 0,
          firstImageUrlPrefix: imageContents[0]?.image_url?.url?.substring(0, 50) || 'N/A',
        });
        
        // Add timeout protection for OpenAI API call
        let completion;
        try {
          const openAIPromise = openai.chat.completions.create({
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
   - The score MUST NOT end in 0 or 5 (e.g., DO NOT use 70, 75, 80, 85, 90, 95, 100, 65, 60, 55, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5, or 0)
   - Valid ending digits: 1, 2, 3, 4, 6, 7, 8, 9
   - Examples of CORRECT scores: 73, 84, 67, 92, 58, 41, 26, 89, 34, 76, 12, 23, 44, 56, 68, 79, 81, 93, 97, 99
   - Examples of INCORRECT scores: 70, 75, 80, 85, 90, 95, 100, 65, 60, 55, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5, 0
   - If you calculate a score that would naturally end in 0 or 5, adjust it to end in 1, 2, 3, 4, 6, 7, 8, or 9 instead
   - For example: 70 → use 71, 72, 73, 74, 76, 77, 78, or 79 | 75 → use 74, 76, 77, 78, or 79 | 80 → use 81, 82, 83, 84, 86, 87, 88, or 89 | 100 → use 96, 97, 98, or 99
   
2. A structured JSON response with:
   - score: number (1-100, whole number ending in 1, 2, 3, 4, 6, 7, 8, or 9) - comprehensive score based on all provided images
   - what_looks_good: array of detailed positive observations (mention which angle(s) showed these if multiple images, be specific about what you observe)
   - needs_attention: array of detailed areas that need improvement (note which angle(s) revealed these if multiple images, explain what needs work)
   - concerns: array of any visible concerns that should be discussed with a dentist (be specific about what you see)
   - recommendations: object with daily_routines (array of detailed, actionable suggestions) and weekly_routines (array of detailed, actionable suggestions)

Be thorough and detailed in your observations. Provide specific, actionable feedback. Mention specific teeth, areas, or conditions when relevant. This is NOT medical advice. Be friendly, encouraging, and always recommend seeing a dentist for any concerns. Work with whatever images are provided - even a single front view can provide valuable insights.`,
              },
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: `Analyze the provided ${backgroundUploadedPhotos.length} image${backgroundUploadedPhotos.length > 1 ? 's' : ''} from ${backgroundUploadedPhotos.length === 1 ? 'the' : 'the following'} angle${backgroundUploadedPhotos.length > 1 ? 's' : ''}: ${backgroundUploadedPhotos.map(p => p.angle).join(', ')}. Provide a detailed, comprehensive oral hygiene assessment in the requested JSON format. Be thorough and specific in your observations. ${backgroundUploadedPhotos.length > 1 ? 'Consider all angles together for the most accurate assessment.' : 'Analyze what you can see from this single angle.'}`,
                  },
                  ...imageContents,
                ],
              },
            ],
            response_format: { type: 'json_object' },
          });
          
          const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error('OpenAI API call timed out after 60 seconds')), 60000);
          });
          
          console.log(`[Analysis API] Starting OpenAI API call for analysis ID: ${analysisId}`);
          completion = await Promise.race([openAIPromise, timeoutPromise]) as Awaited<typeof openAIPromise>;
          console.log(`[Analysis API] OpenAI API call completed successfully for analysis ID: ${analysisId}`);
        } catch (openAIError: any) {
          console.error(`[Analysis API] OpenAI API error for analysis ID ${analysisId}:`, {
            message: openAIError.message,
            name: openAIError.name,
            status: openAIError.status,
            code: openAIError.code,
            type: openAIError.type,
            stack: openAIError.stack,
          });
          throw new Error(`OpenAI API error: ${openAIError.message || 'Unknown error'}`);
        }

        console.log(`[Analysis API] OpenAI analysis completed for analysis ID: ${analysisId}`);
        const analysisResult = JSON.parse(completion.choices[0].message.content || '{}');
        console.log(`[Analysis API] 🎯 RAW AI SCORE for ID ${analysisId}:`, analysisResult.score, `(ends in ${(analysisResult.score || 0) % 10}) - WILL BE ADJUSTED IF NEEDED`);
        console.log(`[Analysis API] Analysis result summary for ID ${analysisId}:`, {
          hasScore: !!analysisResult.score,
          whatLooksGoodCount: analysisResult.what_looks_good?.length || 0,
          needsAttentionCount: analysisResult.needs_attention?.length || 0,
          concernsCount: analysisResult.concerns?.length || 0,
          dailyRoutinesCount: analysisResult.recommendations?.daily_routines?.length || 0,
          weeklyRoutinesCount: analysisResult.recommendations?.weekly_routines?.length || 0,
        });

        // Update status to generating_recommendations
        console.log(`[Analysis API] Updating status to 'generating_recommendations' for analysis ID: ${analysisId}`);
        const { error: stageUpdateError } = await backgroundSupabase
          .from('analyses')
          .update({ processing_stage: 'generating_recommendations' })
          .eq('id', analysisId);
        
        if (stageUpdateError) {
          console.error(`[Analysis API] Failed to update status to generating_recommendations for analysis ID: ${analysisId}:`, stageUpdateError);
          throw new Error(`Failed to update processing stage: ${stageUpdateError.message}`);
        }
        console.log(`[Analysis API] Status updated to 'generating_recommendations' successfully for analysis ID: ${analysisId}`);

        // Update analysis with results
        console.log(`[Analysis API] Updating analysis with results for analysis ID: ${analysisId}`);
        
        // Ensure score is a whole number between 1-100 (not rounded to increments of 5)
        let finalScore = Math.round(analysisResult.score || 0);
        console.log(`[Analysis API] Raw AI score: ${analysisResult.score}, After rounding: ${finalScore}, ends in: ${finalScore % 10}`);
        
        // Clamp to valid range 1-100
        finalScore = Math.max(1, Math.min(100, finalScore));
        
        // Valid ending digits: 1, 2, 3, 4, 6, 7, 8, 9 (NOT 0 or 5)
        const validEndings = [1, 2, 3, 4, 6, 7, 8, 9];
        let lastDigit = finalScore % 10;
        
        console.log(`[Analysis API] Score: ${finalScore}, Last digit: ${lastDigit}`);
        
        // If score ends in 0 or 5, ALWAYS adjust it to end in a valid digit
        // This works regardless of how many photos were uploaded
        if (lastDigit === 0 || lastDigit === 5) {
          console.log(`[Analysis API] ⚠️ Score ${finalScore} ends in ${lastDigit} - ADJUSTING...`);
          
          // Get the base (tens place) - e.g., 75 -> 70, 80 -> 80, 5 -> 0, 100 -> 100
          const baseScore = Math.floor(finalScore / 10) * 10;
          
          // Special cases
          if (finalScore === 100) {
            // 100 -> 96, 97, 98, or 99
            finalScore = 100 - (Math.floor(Math.random() * 4) + 1);
            console.log(`[Analysis API] ✅ Adjusted 100 to: ${finalScore}`);
          } else if (finalScore === 0) {
            // 0 -> 1, 2, 3, or 4
            finalScore = Math.floor(Math.random() * 4) + 1;
            console.log(`[Analysis API] ✅ Adjusted 0 to: ${finalScore}`);
          } else if (finalScore === 5) {
            // 5 -> 6, 7, 8, or 9
            finalScore = 5 + (Math.floor(Math.random() * 4) + 1);
            console.log(`[Analysis API] ✅ Adjusted 5 to: ${finalScore}`);
          } else {
            // For all other scores ending in 0 or 5 (10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95)
            // Pick a random valid ending and add it to the base
            const randomValidEnding = validEndings[Math.floor(Math.random() * validEndings.length)];
            const candidateScore = baseScore + randomValidEnding;
            
            // Ensure we stay in bounds (1-100)
            if (candidateScore > 100) {
              // This should only happen if baseScore is 100, but we already handled that case above
              // But just in case, use 96-99
              finalScore = 100 - (Math.floor(Math.random() * 4) + 1);
              console.log(`[Analysis API] ✅ Adjusted to: ${finalScore} (overflow protection)`);
            } else if (candidateScore < 1) {
              // This should only happen if baseScore is 0, but we already handled that case above
              // But just in case, use 1-4
              finalScore = Math.floor(Math.random() * 4) + 1;
              console.log(`[Analysis API] ✅ Adjusted to: ${finalScore} (underflow protection)`);
            } else {
              finalScore = candidateScore;
              console.log(`[Analysis API] ✅ Adjusted ${baseScore + lastDigit} to: ${finalScore} (base: ${baseScore}, ending: ${randomValidEnding})`);
            }
          }
        }
        
        // Final validation: ensure the score ends in a valid digit (double-check)
        // This is a safety net - should never be needed, but ensures we never return invalid scores
        lastDigit = finalScore % 10;
        if (lastDigit === 0 || lastDigit === 5) {
          console.log(`[Analysis API] ⚠️⚠️⚠️ WARNING: Score ${finalScore} STILL ends in ${lastDigit} - FORCING adjustment...`);
          // Force adjustment - this should never happen, but just in case
          const baseScore = Math.floor(finalScore / 10) * 10;
          const randomValidEnding = validEndings[Math.floor(Math.random() * validEndings.length)];
          const forcedScore = baseScore + randomValidEnding;
          finalScore = Math.max(1, Math.min(100, forcedScore));
          console.log(`[Analysis API] ✅✅✅ FORCED adjustment to: ${finalScore}`);
          
          // Triple-check (paranoid but safe)
          const tripleCheck = finalScore % 10;
          if (tripleCheck === 0 || tripleCheck === 5) {
            // Last resort: just pick a random valid score in the same range
            const minScore = Math.max(1, baseScore - 9);
            const maxScore = Math.min(100, baseScore + 9);
            const validScoresInRange = [];
            for (let s = minScore; s <= maxScore; s++) {
              if (s % 10 !== 0 && s % 10 !== 5) {
                validScoresInRange.push(s);
              }
            }
            if (validScoresInRange.length > 0) {
              finalScore = validScoresInRange[Math.floor(Math.random() * validScoresInRange.length)];
              console.log(`[Analysis API] ✅✅✅✅ TRIPLE-CHECK adjustment to: ${finalScore}`);
            } else {
              // Absolute fallback: use a safe score
              finalScore = 73; // A safe score that ends in 3
              console.log(`[Analysis API] ✅✅✅✅✅ ABSOLUTE FALLBACK to: ${finalScore}`);
            }
          }
        }
        
        console.log(`[Analysis API] ✅✅✅ FINAL ADJUSTED SCORE for ID ${analysisId}: ${finalScore} (ends in ${finalScore % 10}) - THIS IS WHAT GETS SAVED`);
        
        const { data: analysis, error: dbError } = await backgroundSupabase
          .from('analyses')
          .update({
            score: finalScore,
            summary: {
              what_looks_good: analysisResult.what_looks_good || [],
              needs_attention: analysisResult.needs_attention || [],
              concerns: analysisResult.concerns || [],
            },
            recommendations: {
              daily_routines: analysisResult.recommendations?.daily_routines || [],
              weekly_routines: analysisResult.recommendations?.weekly_routines || [],
            },
            status: 'completed',
            processing_stage: 'completed',
          })
          .eq('id', analysisId)
          .select()
          .single();

        if (dbError) {
          console.error(`[Analysis API] Database error updating analysis ID ${analysisId}:`, {
            error: dbError.message,
            code: dbError.code,
            details: dbError.details,
            hint: dbError.hint,
          });
          // Mark as failed
          await backgroundSupabase
            .from('analyses')
            .update({ 
              status: 'failed',
              error_message: `Database error: ${dbError.message}`
            })
            .eq('id', analysisId);
          return; // Exit async function, don't return HTTP response here
        }

        console.log(`[Analysis API] Analysis completed successfully - ID: ${analysis.id}, Score: ${analysis.score}`);
      } catch (processError: any) {
        console.error(`[Analysis API] Error processing analysis ID ${analysisId} in background:`, {
          message: processError.message,
          name: processError.name,
          stack: processError.stack,
          photoCount: backgroundUploadedPhotos?.length || 0,
          photoAngles: backgroundUploadedPhotos?.map(p => p.angle).join(', ') || 'unknown',
        });
        
        // Mark analysis as failed with detailed error message
        const errorMessage = processError.message 
          ? `Analysis processing failed: ${processError.message}` 
          : 'Analysis processing failed due to an unknown error';
        
        try {
          await backgroundSupabase
            .from('analyses')
            .update({ 
              status: 'failed',
              error_message: errorMessage
            })
            .eq('id', analysisId);
          console.log(`[Analysis API] Marked analysis ID ${analysisId} as failed with error message`);
        } catch (updateError: any) {
          console.error(`[Analysis API] Failed to mark analysis ID ${analysisId} as failed:`, {
            error: updateError.message,
            originalError: processError.message,
          });
        }
      }
    })().catch(async (error) => {
      // Catch any unhandled promise rejections
      console.error(`[Analysis API] Unhandled error in background processing for analysis ID ${analysisId}:`, {
        message: error.message,
        name: error.name,
        stack: error.stack,
      });
      try {
        await backgroundSupabase.from('analyses').update({ 
          status: 'failed',
          error_message: `Unhandled error: ${error.message || 'Unknown error'}`
        }).eq('id', analysisId);
        console.log(`[Analysis API] Marked analysis ID ${analysisId} as failed from unhandled error`);
      } catch (updateError) {
        console.error(`[Analysis API] Failed to mark analysis ID ${analysisId} as failed after unhandled error:`, updateError);
      }
    }); // Promise created by the async IIFE with catch handler
    
    // Use proper background processing API to keep the function alive after response is sent
    // Try after() first (Next.js 15.1+), then fallback to waitUntil() from @vercel/functions
    try {
      if (typeof after === 'function') {
        after(() => backgroundProcessing);
        console.log('[Analysis API] Using after() for background processing');
      } else if (typeof waitUntil === 'function') {
        waitUntil(backgroundProcessing);
        console.log('[Analysis API] Using waitUntil() from @vercel/functions for background processing');
      } else {
        throw new Error('Neither after() nor waitUntil() available');
      }
    } catch (error: any) {
      // Fallback: if neither API is available, log a warning but still start the background processing
      // The processing may not complete if the function is terminated early
      console.warn('[Analysis API] Background processing APIs not available, processing may be terminated early:', error?.message || error);
      // Start the background processing anyway (may not complete)
      backgroundProcessing.catch((error: any) => {
        console.error('[Analysis API] Background processing failed (not wrapped in background API):', error);
      });
    }

    // Return the analysis record immediately with processing status
    console.log('[Analysis API] Returning analysis immediately with processing status');
    return NextResponse.json(analysisRecord, { headers: corsHeaders });
  } catch (error: any) {
    console.error('[Analysis API] Unexpected error:', {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
    
    // If we created an analysis record, mark it as failed
    // Note: analysisId might not be in scope if error occurred before creation
    // We'll handle this by checking if we can find a recent processing analysis for this user
    try {
      if (user && supabase) {
        const { data: recentAnalysis } = await supabase
          .from('analyses')
          .select('id')
          .eq('user_id', user.id)
          .eq('status', 'processing')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        if (recentAnalysis) {
          await supabase
            .from('analyses')
            .update({ status: 'failed' })
            .eq('id', recentAnalysis.id);
        }
      }
    } catch (updateError) {
      console.error('[Analysis API] Failed to mark analysis as failed:', updateError);
    }
    
    return NextResponse.json({ error: error.message || 'Analysis failed' }, { status: 500, headers: corsHeaders });
  }
}

