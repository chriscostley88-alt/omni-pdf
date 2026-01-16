
import { GoogleGenAI, Type } from "@google/genai";
import { AiAction } from "../types";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    // Correctly initialize using the process.env.API_KEY named parameter
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  async processContent(content: string, action: AiAction): Promise<string> {
    const response = await this.ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Perform the following action: ${action}\n\nContent:\n${content}`,
      config: {
        systemInstruction: "You are a professional document editor. Provide clear, well-structured text output. Avoid markdown code blocks if just returning text, but keep formatting clean.",
      },
    });

    return response.text || "Error processing content.";
  }

  async extractFromImage(base64Image: string): Promise<string> {
    const imagePart = {
      inlineData: {
        mimeType: 'image/png',
        data: base64Image.split(',')[1],
      },
    };
    
    const textPart = {
      text: "Extract all text from this image and format it into professional, logical paragraphs. Remove any garbage characters and preserve structure."
    };

    const response = await this.ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts: [imagePart, textPart] },
    });

    return response.text || "No text could be extracted.";
  }
}

export const gemini = new GeminiService();
