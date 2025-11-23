'use server';

import { generateImageVariation } from '@/ai/assist_flow/generate-image-variation-flow';
import { revalidatePath } from 'next/cache';

export async function generateImageVariationAction(
  imageUrl: string,
  color: string,
  style: 'traditional' | 'modern' | 'simplistic'
) {
  try {
    const result = await generateImageVariation({ imageUrl, color, style });
    revalidatePath('/inspiration-corner');
    return result;
  } catch (error) {
    console.error('Error generating image variation:', error);
    return { error: 'Failed to generate image variation. Please try again.' };
  }
}
