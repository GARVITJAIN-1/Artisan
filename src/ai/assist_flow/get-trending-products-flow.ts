'use server';

/**
 * @fileOverview Finds currently trending products in the artisan and handmade market.
 * LOCALIZED OUTPUT: Respond in English / Hindi / Kannada based on input.
 *
 * - getTrendingProducts - A function that returns a list of trending products.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const GetTrendingProductsInputSchema = z.object({
  language: z.string().optional().describe("Language code: en, hi, kn."),
  languageLabel: z.string().optional().describe("Human name of the language."),
  logoUrl: z.string().optional(),
});

export type GetTrendingProductsInput = z.infer<typeof GetTrendingProductsInputSchema>;

const GetTrendingProductsOutputSchema = z.object({
  products: z.array(
    z.object({
      name: z.string().describe("The name of the trending product."),
      description: z.string().describe("A brief (1-sentence) explanation of why this product is trending."),
      googleSearchQuery: z.string().describe("A concise Google search query for inspiration."),
    })
  ).describe("A list of 5 currently trending handmade or artisan products."),
});
export type GetTrendingProductsOutput = z.infer<typeof GetTrendingProductsOutputSchema>;

export async function getTrendingProducts(input: GetTrendingProductsInput): Promise<GetTrendingProductsOutput> {
  return getTrendingProductsFlow(input);
}

// DEV ONLY — local logo from chat environment
const DEFAULT_LOGO_PATH = "/mnt/data/c918caa3-e790-4f7c-b362-649d54f23baf.png";

const prompt = ai.definePrompt({
  name: "getTrendingProductsPrompt",
  input: { schema: GetTrendingProductsInputSchema },
  output: { schema: GetTrendingProductsOutputSchema },
  prompt: `
You are a market trend analyst specializing in artisan handmade goods.

{{#if languageLabel}}
IMPORTANT: Respond **ONLY** in {{languageLabel}} ({{language}}).
If no language is provided, default to English.
{{/if}}

Preserve placeholders like {productName}, {city}, {year} exactly.

If logo or brand context provided, use this for consistency: {{logoUrl}}

Provide 5 currently trending artisan products.
For each product provide:
1. Name (short)
2. One-sentence reason for trending
3. Google image search query (in the same language)

Return JSON: { "products": [ { name, description, googleSearchQuery }, ... ] }
`
});

const getTrendingProductsFlow = ai.defineFlow(
  {
    name: "getTrendingProductsFlow",
    inputSchema: GetTrendingProductsInputSchema,
    outputSchema: GetTrendingProductsOutputSchema,
  },
  async (input) => {
    const language = (input as any).language || "en";

    const languageLabelMap: any = {
      en: "English",
      hi: "Hindi",
      kn: "Kannada",
    };

    const languageLabel =
      input.languageLabel || languageLabelMap[language] || "English";

    const logoUrl = (input.logoUrl || DEFAULT_LOGO_PATH);

    const { output } = await prompt({
      ...input,
      language,
      languageLabel,
      logoUrl,
    });

    if (!output || !output.products) {
      throw new Error("Failed to generate trending products.");
    }

    return output;
  }
);
