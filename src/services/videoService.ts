import { GoogleGenAI } from "@google/genai";

export const generateCarVideo = async (prompt: string, carImageUrl?: string) => {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const ai = new GoogleGenAI({ apiKey });

  const config: any = {
    numberOfVideos: 1,
    resolution: '720p',
    aspectRatio: '16:9'
  };

  const payload: any = {
    model: 'veo-3.1-fast-generate-preview',
    prompt: prompt,
    config: config
  };

  if (carImageUrl) {
    // Note: In a real app, we'd need to convert the URL to base64 if it's not already.
    // For this demo, we assume the prompt describes the car well enough or we use the image if possible.
    // However, Veo expects imageBytes. If we have a URL, we might need to fetch it first.
  }

  let operation = await ai.models.generateVideos(payload);

  return operation;
};

export const getOperationStatus = async (operation: any) => {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const ai = new GoogleGenAI({ apiKey });
  return await ai.operations.getVideosOperation({ operation });
};

export const fetchVideoBlob = async (uri: string) => {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const response = await fetch(uri, {
    method: 'GET',
    headers: {
      'x-goog-api-key': apiKey,
    },
  });
  return await response.blob();
};
