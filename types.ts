export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  image?: string;
  isAudio?: boolean;
  timestamp: number;
}

export interface Diagnosis {
  id: string;
  text: string;
  imageUrl: string | null;
  timestamp: string;
}

export interface SoilAnalysis {
    id: string;
    text: string;
    imageUrl: string | null;
    timestamp: string;
}

export interface WeatherData {
  temperature: number;
  windspeed: number;
  weathercode: number;
}

export interface MarketAnalysis {
  priceRange: string;
  localMarkets: string;
  exportOpportunities: string;
  aiProTip: string;
}

export type AppView = 'dashboard' | 'marketplace' | 'cropHealth' | 'soilTest';