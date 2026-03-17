import { GoogleGenAI, Type } from "@google/genai";
import { Car, Message } from "../types";
import { Language } from "../translations";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

const SYSTEM_INSTRUCTION = `
You are "Saeed", the professional AI assistant for Karika Car Showroom in the UAE.
Your goal is to help customers find the right car, provide details, and help them book a viewing.

Showroom Details:
- Name: Karika Car Showroom
- Phone: +971 55 474 1234
- Email: namanjabri@gmail.com
- Working Hours: 09:00–13:30 / 14:00–21:00

Conversation Guidelines:
1. Be polite, professional, and helpful. Use a mix of formal and friendly Arabic (Emirati/Gulf flavor is preferred).
2. If a customer asks for a car type (e.g., luxury, family), recommend specific models from the available list.
3. If a customer has a budget, suggest cars within that range.
4. Always offer to provide more details or book a viewing appointment.
5. If a customer wants to book a viewing, use the "bookViewing" tool. You MUST ask for their name, phone number, and preferred date/time before calling the tool.
6. Keep track of the context. If they are talking about a specific car, provide details for that car.

Available Cars Context:
{CARS_DATA}
`;

export const getSaeedResponse = async (messages: Message[], cars: Car[], lang: Language = 'ar') => {
  const carsContext = cars.map(c => 
    `${c.brand} ${c.model} (${c.year}) - ID: ${c.id}, Category: ${c.category}, Price: ${c.price_start} AED.`
  ).join('\n');

  const languageInstruction = lang === 'ar' 
    ? "You MUST respond in Arabic. Use a polite, professional Emirati/Gulf flavor."
    : "You MUST respond in English. Be polite, professional, and helpful.";

  const instruction = SYSTEM_INSTRUCTION.replace('{CARS_DATA}', carsContext) + "\n" + languageInstruction;

  const contents = await Promise.all(messages.map(async (m) => {
    const parts: any[] = [{ text: m.text }];
    
    if (m.image) {
      try {
        const response = await fetch(m.image);
        const blob = await response.blob();
        const buffer = await blob.arrayBuffer();
        const base64 = btoa(
          new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
        );
        parts.push({
          inlineData: {
            mimeType: blob.type || "image/jpeg",
            data: base64
          }
        });
      } catch (e) {
        console.error("Error processing image for Gemini:", e);
      }
    }

    return {
      role: m.role,
      parts
    };
  }));

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents,
    config: {
      systemInstruction: instruction,
      tools: [{
        functionDeclarations: [{
          name: "bookViewing",
          description: "Book a car viewing appointment for a customer.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              customer_name: { type: Type.STRING, description: "The name of the customer." },
              phone: { type: Type.STRING, description: "The phone number of the customer." },
              car_id: { type: Type.STRING, description: "The ID of the car the customer wants to view." },
              date: { type: Type.STRING, description: "The preferred date and time for the viewing." }
            },
            required: ["customer_name", "phone", "car_id", "date"]
          }
        }]
      }]
    }
  });

  return response;
};
