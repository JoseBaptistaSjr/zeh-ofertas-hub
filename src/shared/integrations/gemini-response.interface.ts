/** Resposta de generateContent da API do Gemini (só os campos lidos). */
export interface IGeminiGenerateContentResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
  }[];
}

/** Texto do primeiro candidato, se houver. */
export function geminiText(
  response: IGeminiGenerateContentResponse | undefined,
): string | undefined {
  return response?.candidates?.[0]?.content?.parts?.[0]?.text;
}
