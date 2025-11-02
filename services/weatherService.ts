
import { WeatherData } from '../types';

const cityCoordinates: { [key: string]: { lat: number; lon: number } } = {
  'rajahmundry': { lat: 17.005, lon: 81.78 },
  'guntur': { lat: 16.3067, lon: 80.4365 },
  'vijayawada': { lat: 16.5062, lon: 80.6480 },
  'visakhapatnam': { lat: 17.6868, lon: 83.2185 },
  'tirupati': { lat: 13.6288, lon: 79.4192 },
  'hyderabad': { lat: 17.3850, lon: 78.4867 },
  'chennai': { lat: 13.0827, lon: 80.2707 },
  'bengaluru': { lat: 12.9716, lon: 77.5946 },
};

export const fetchWeatherForCity = async (city: string): Promise<WeatherData> => {
  const coords = cityCoordinates[city.toLowerCase().trim()];
  if (!coords) {
    throw new Error(`Weather data for "${city}" is not available. Please try a major city in the region.`);
  }
  
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current_weather=true`);
  if (!response.ok) {
    throw new Error('Failed to fetch weather data.');
  }
  const data = await response.json();
  return data.current_weather;
};
