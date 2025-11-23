'use server';

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const GenerateImageVariationInputSchema = z.object({
  imageUrl: z.string().describe("URL of the artisan's product image."),
  color: z.string().describe("The desired new color for the product."),
  style: z.enum(["traditional", "modern", "simplistic"]).describe("The desired new style for the product."),
});
export type GenerateImageVariationInput = z.infer<typeof GenerateImageVariationInputSchema>;

const GenerateImageVariationOutputSchema = z.object({
  imageUrl: z.string().describe("URL of the generated image variation."),
});
export type GenerateImageVariationOutput = z.infer<typeof GenerateImageVariationOutputSchema>;

export async function generateImageVariation(input: GenerateImageVariationInput): Promise<GenerateImageVariationOutput> {
  return generateImageVariationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateImageVariationPrompt',
  input: { schema: GenerateImageVariationInputSchema },
  output: { schema: GenerateImageVariationOutputSchema },
  prompt: `
    You are an expert AI image editor. Your task is to regenerate an artisan's product image with a new color and style.

    - **Source Image:** {{imageUrl}}
    - **New Color:** {{color}}
    - **New Style:** {{style}}

    Generate a new image that accurately reflects the requested changes while preserving the original product's form and identity. Return a JSON object with the URL of the new image.
  `,
});

const generateImageVariationFlow = ai.defineFlow(
  {
    name: 'generateImageVariationFlow',
    inputSchema: GenerateImageVariationInputSchema,
    outputSchema: GenerateImageVariationOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    if (!output || !output.imageUrl) {
      throw new Error("Failed to generate image variation.");
    }
    return output;
  }
);
