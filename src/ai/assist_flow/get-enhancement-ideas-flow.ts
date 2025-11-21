'use server';

/**
 * @fileOverview Generates personalized product enhancement ideas for artisans based on their product description,
 * and provides a Google search query for each idea. Output is localized to the requested language.
 *
 * - getEnhancementIdeas - A function that returns a list of enhancement ideas with search queries.
 * - GetEnhancementIdeasInput - The input type for the getEnhancementIdeas function.
 * - GetEnhancementIdeasOutput - The return type for the getEnhancementIdeasOutput function.
 *
 * Developer note: this file uses an uploaded logo path from the current session as a default logoUrl.
 * The local path (dev-only) is:
 * /mnt/data/c918caa3-e790-4f7c-b362-649d54f23baf.png
 *
 * For production, copy that file into your project's public/ folder (for example: /public/artisan-logo.png)
 * and change DEFAULT_LOGO_PATH to '/artisan-logo.png'.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const GetEnhancementIdeasInputSchema = z.object({
  productName: z.string().describe("The name or type of the artisan's product."),
  productDescription: z.string().describe("A brief description of the artisan's product."),
  // Optional multilingual + branding fields:
  language: z.string().optional().describe('ISO language code to request output in, e.g. en, hi, kn.'),
  languageLabel: z.string().optional().describe('Human readable language label, e.g. English, Hindi, Kannada.'),
  logoUrl: z.string().optional().describe('Optional URL/path to a brand logo for context.'),
});
export type GetEnhancementIdeasInput = z.infer<typeof GetEnhancementIdeasInputSchema>;

const GetEnhancementIdeasOutputSchema = z.object({
  ideas: z
    .array(
      z.object({
        title: z.string().describe('A catchy title for the enhancement idea.'),
        description: z
          .string()
          .describe('A detailed but concise (1-2 sentences) description of the idea, explaining the enhancement and why it would appeal to current market trends.'),
        googleSearchQuery: z.string().describe("A concise Google search query that will return inspirational images for this idea."),
      })
    )
    .min(3)
    .max(3)
    .describe('A list of 3 distinct and creative product enhancement ideas, each with a title, description, and a Google search query.'),
});
export type GetEnhancementIdeasOutput = z.infer<typeof GetEnhancementIdeasOutputSchema>;

export async function getEnhancementIdeas(input: GetEnhancementIdeasInput): Promise<GetEnhancementIdeasOutput> {
  return getEnhancementIdeasFlow(input);
}

// DEV default logo path (from this chat/dev environment).
// NOTE: this path is only available in this chat/dev environment and must be replaced before production.
const DEFAULT_LOGO_PATH = '/mnt/data/c918caa3-e790-4f7c-b362-649d54f23baf.png';

const prompt = ai.definePrompt({
  name: 'getEnhancementIdeasPrompt',
  input: { schema: GetEnhancementIdeasInputSchema },
  output: { schema: GetEnhancementIdeasOutputSchema },
  prompt: `You are an expert product designer and marketing strategist specializing in the artisan and handmade goods sector. Your goal is to provide innovative, out-of-the-box ideas.

{{#if languageLabel}}
IMPORTANT: Always produce the reply in the requested language: {{languageLabel}} ({{language}}).
If no language is specified, default to English.
{{/if}}

Preserve placeholders (such as {productName}, {city}, {artisanName}, {last4Digits}, {year}) exactly as-is.
If a logo or brand context is provided, its URL is: {{logoUrl}}.

An artisan has provided the following information about their product:
- Product Name: {{productName}}
- Product Description: {{productDescription}}

Your task:
1. Analyze the artisan's product based on the provided description.
2. Research current market trends and think beyond the obvious.
3. Generate 3 distinct, creative, and actionable enhancement ideas. Avoid simple variations; propose meaningful differentiators (new materials, collaborations, novel use-cases, hybrid artforms, packaging or value-add services).
4. For each idea, provide:
   - title: a catchy short title (5 words max)
   - description: 1-2 concise sentences that explain the enhancement and why it will appeal to customers
   - googleSearchQuery: a concise Google search query that will return inspirational images for that idea.
5. Make sure each idea is feasible for small-scale artisans and considers cost and craftsmanship.

Constraints:
- Keep each description to 1-2 sentences.
- Return exactly a JSON object matching the output schema: { "ideas": [ { "title": "...", "description": "...", "googleSearchQuery": "..." }, ... ] }.
- Do not invent copyrighted product names or trademarked brand names.
- If instructed to produce the response in a particular language, ensure the entire output (titles, descriptions, and googleSearchQuery text) is in that language.

Example valid output:
{
  "ideas": [
    {
      "title": "Handwritten Poem Mugs",
      "description": "Collaborate with local poets to inscribe short handwritten verses on mugs, adding emotional value and uniqueness to each piece.",
      "googleSearchQuery": "ceramic mug with handwritten poetry"
    },
    ...
  ]
}
`,
});

const getEnhancementIdeasFlow = ai.defineFlow(
  {
    name: 'getEnhancementIdeasFlow',
    inputSchema: GetEnhancementIdeasInputSchema,
    outputSchema: GetEnhancementIdeasOutputSchema,
  },
  async (input) => {
    // Normalize language defaults + label
    const language = (input as any).language || 'en';
    const languageLabelMap: Record<string, string> = {
      en: 'English',
      hi: 'Hindi',
      kn: 'Kannada',
    };
    const languageLabel = (input as any).languageLabel || languageLabelMap[language] || language;
    const logoUrl = (input as any).logoUrl || DEFAULT_LOGO_PATH;

    // Call the prompt with multilingual instruction and logo context
    const { output } = await prompt({
      ...input,
      language,
      languageLabel,
      logoUrl,
    });

    if (!output || !output.ideas) {
      throw new Error("Failed to generate enhancement ideas.");
    }

    return output;
  }
);
