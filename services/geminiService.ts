
import { GoogleGenAI, Type } from "@google/genai";
import { Bundle } from "../types";

// Inicialização única conforme diretrizes: "The API key must be obtained exclusively from process.env.API_KEY"
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function analyzeInventory(bundles: Bundle[]): Promise<string> {
  const prompt = `Analise este inventário industrial Gerdau: ${bundles.length} itens coletados. 
  Resuma em 10 palavras a produtividade do turno atual.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "Pátio Gerdau Operacional.";
  } catch (error) {
    console.error("Erro sumário IA:", error);
    return "Conectado ao sistema central.";
  }
}

export async function identifyTagFromImage(base64Image: string): Promise<any> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Image
          }
        },
        {
          text: `Você é um scanner industrial de alta precisão para etiquetas de aço GERDAU (Brasil). 
          Extraia os seguintes campos da etiqueta amarela:
          1. ID: O número de rastreabilidade (ex: 20240102-3-4 ou similar).
          2. Material: Descrição do perfil (ex: W200x22, Perfil I, etc).
          3. Peso: Valor numérico em kg.
          4. Comprimento: Valor em metros (ex: 12m).
          5. Norma: Especificação técnica (ex: ASTM A572 G50).
          Ignore ruídos visuais. Retorne APENAS o JSON solicitado.`
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            material: { type: Type.STRING },
            weight: { type: Type.NUMBER },
            length: { type: Type.STRING },
            standard: { type: Type.STRING },
            found: { 
              type: Type.BOOLEAN, 
              description: "True apenas se encontrar uma etiqueta Gerdau válida na imagem" 
            }
          },
          required: ["found"]
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    if (result.found && (result.id || result.material)) return result;
    return null;
  } catch (e) {
    console.error("Erro leitura Gerdau:", e);
    return null;
  }
}
