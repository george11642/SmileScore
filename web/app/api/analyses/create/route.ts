import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { openai } from '@/lib/openai/client';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { photo_url, photo_storage_path } = body;

    if (!photo_url || !photo_storage_path) {
      return NextResponse.json({ error: 'Missing photo data' }, { status: 400 });
    }

    // Download image from Supabase Storage
    const adminSupabase = createAdminClient();
    const { data: imageData, error: downloadError } = await adminSupabase.storage
      .from('user-photos')
      .download(photo_storage_path);

    if (downloadError || !imageData) {
      return NextResponse.json({ error: 'Failed to download image' }, { status: 500 });
    }

    // Convert blob to base64
    const arrayBuffer = await imageData.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64Image = buffer.toString('base64');

    // Call OpenAI Vision API
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `You are an oral hygiene assistant. Analyze the provided image of teeth/smile and provide:
1. A numeric score from 0-100 based on visible oral hygiene (tooth coloration, plaque, gum redness, surface staining, alignment, cleanliness)
2. A structured JSON response with:
   - score: number (0-100)
   - what_looks_good: array of positive observations
   - needs_attention: array of areas that need improvement
   - concerns: array of any visible concerns that should be discussed with a dentist
   - recommendations: object with daily_routines (array) and weekly_routines (array) of non-medical suggestions

Remember: This is NOT medical advice. Be friendly, encouraging, and always recommend seeing a dentist for any concerns.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analyze this image and provide the oral hygiene assessment in the requested JSON format.',
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`,
              },
            },
          ],
        },
      ],
      response_format: { type: 'json_object' },
    });

    const analysisResult = JSON.parse(completion.choices[0].message.content || '{}');

    // Store analysis in database
    const { data: analysis, error: dbError } = await supabase
      .from('analyses')
      .insert({
        user_id: user.id,
        photo_url,
        photo_storage_path,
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
      })
      .select()
      .single();

    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    return NextResponse.json(analysis);
  } catch (error: any) {
    console.error('Analysis error:', error);
    return NextResponse.json({ error: error.message || 'Analysis failed' }, { status: 500 });
  }
}

