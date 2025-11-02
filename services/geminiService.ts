
import { GoogleGenAI, Modality, Chat } from "@google/genai";

const API_KEY = "AIzaSyCHmdCxs_DXoRjZXlrAVfu6L7mMEuivxYo";

if (!API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const textModel = 'gemini-2.5-flash';
const visionModel = 'gemini-2.5-flash'; 
const ttsModel = 'gemini-2.5-flash-preview-tts';

let chat: Chat | null = null;

// --- Chat Session Management ---

export const startChat = () => {
  chat = ai.chats.create({
    model: textModel,
    config: {
      systemInstruction: "You are a friendly and helpful AI assistant for Indian farmers. Your persona is that of a knowledgeable agricultural expert. Your primary goal is to be helpful and provide accurate, practical information. First, detect the language of the user's message. Then, provide your entire response in that same language. If the user sends an image for diagnosis, provide a detailed analysis and step-by-step remedy. Be concise and clear in all your responses.",
    },
  });
};

export const sendMessageInChat = async (message: string): Promise<string> => {
  if (!chat) {
    startChat();
  }
  const response = await (chat as Chat).sendMessage({ message });
  return response.text;
};

export const sendMessageWithImageInChat = async (prompt: string, imageBase64: string, mimeType: string): Promise<string> => {
    if (!chat) {
        startChat();
    }
    const imagePart = { inlineData: { data: imageBase64, mimeType } };
    const textPart = { text: prompt };
    
    // FIX: The `sendMessage` method expects an object with a `message` property containing the parts.
    const response = await (chat as Chat).sendMessage({ message: [textPart, imagePart] });
    return response.text;
};

export const endChat = () => {
    chat = null;
};


// --- Stateless API Calls ---

export const generateText = async (prompt: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: textModel,
    contents: prompt,
  });
  return response.text;
};


export const getMarketAnalysis = async (crop: string, region: string): Promise<string> => {
  const prompt = `
    Act as an expert agribusiness and export advisor for an Indian farmer.
    
    Crop: ${crop}
    Farmer's Location: ${region}, India

    Provide a concise and practical market analysis in JSON format. The JSON object must have these exact keys: "priceRange", "localMarkets", "exportOpportunities", "aiProTip".

    - "priceRange": Current estimated price range (in INR per quintal) for both local mandi and national markets.
    - "localMarkets": List 2-3 top local markets or buyers in the specified region.
    - "exportOpportunities": Name the top 2-3 international countries exporting this crop from India and mention one key quality standard for export.
    - "aiProTip": Provide one actionable, smart tip for this farmer to maximize their profit for this specific crop.

    Example format:
    {
      "priceRange": "Local: ₹2000-₹2200/quintal | National: ₹2300-₹2500/quintal",
      "localMarkets": "1. Rajahmundry Agricultural Market Yard\\n2. Kadiyam Wholesale Market",
      "exportOpportunities": "1. UAE (Requires AGMARK certification)\\n2. Bangladesh (Prefers well-graded produce)",
      "aiProTip": "Consider value-addition by sun-drying a portion of your harvest, which can fetch a 15-20% higher price in urban markets."
    }
  `;

  const response = await ai.models.generateContent({
    model: textModel,
    contents: prompt,
  });
  return response.text;
};


export const generateTextWithImage = async (prompt: string, imageBase64: string, mimeType: string): Promise<string> => {
  const imagePart = {
    inlineData: {
      data: imageBase64,
      mimeType: mimeType,
    },
  };
  const textPart = { text: prompt };

  const response = await ai.models.generateContent({
    model: visionModel,
    contents: { parts: [textPart, imagePart] },
  });
  return response.text;
};

export const getCropDiagnosis = async (imageBase64: string, mimeType: string): Promise<string> => {
  const prompt = "You are a specialized agricultural AI. Analyze this image of a crop leaf. Identify the disease, pest, or deficiency. Provide a detailed, step-by-step remedy plan that is practical for a farmer in India. Structure your response with clear headings: 'Diagnosis:', 'Cause:', and 'Remedy Plan:'.";
  
  const imagePart = {
    inlineData: {
      data: imageBase64,
      mimeType: mimeType,
    },
  };
  const textPart = { text: prompt };

  const response = await ai.models.generateContent({
    model: visionModel,
    contents: { parts: [textPart, imagePart] },
  });
  return response.text;
};

export const generateSpeech = async (text: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: ttsModel,
    contents: [{ parts: [{ text: `Speak this clearly in a friendly tone: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });
  
  const audioPart = response.candidates?.[0]?.content?.parts?.[0];
  if (audioPart && audioPart.inlineData) {
    return audioPart.inlineData.data;
  }
  throw new Error("No audio data returned from API.");
};

export const transcribeAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
    const audioPart = {
        inlineData: {
            data: audioBase64,
            mimeType: mimeType,
        },
    };
    const textPart = { text: "Transcribe this audio clearly. If it's not in English, provide the English translation." };
    
    const response = await ai.models.generateContent({
        model: visionModel, // Vision model can handle audio
        contents: { parts: [audioPart, textPart] },
    });

    return response.text;
};

export async function getSoilAnalysis(imageBase64: string, mimeType: string): Promise<string> {
    const prompt = "You are an expert soil scientist. Analyze the provided image of a soil sample. Based on visual characteristics like color, texture, and structure, provide a detailed analysis. Your analysis should include: 1. Probable soil type (e.g., sandy, clay, loam). 2. Key characteristics and potential nutrient deficiencies or strengths. 3. Recommended crops that would grow well in this soil. 4. Suggestions for improving soil health and fertility. Format the response clearly with headings.";
    
    const imagePart = { inlineData: { data: imageBase64, mimeType } };
    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: { parts: [textPart, imagePart] },
    });
    return response.text;
}
