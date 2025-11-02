
import React, { useState, useEffect, useCallback } from 'react';
import { WeatherData } from '../types';
import { fetchWeatherForCity } from '../services/weatherService';
import { CloudSun, Search, Loader2 } from './Icons';

const WeatherBox: React.FC = () => {
  const [cityInput, setCityInput] = useState("Rajahmundry");
  const [currentCity, setCurrentCity] = useState("Rajahmundry");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchWeather = useCallback(async (city: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchWeatherForCity(city);
      setWeather(data);
      setCurrentCity(city.charAt(0).toUpperCase() + city.slice(1));
    } catch (e: any) {
      setError(e.message);
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(currentCity);
     // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (cityInput) {
      fetchWeather(cityInput);
    }
  };

  return (
    <div className="p-4 bg-white/90 rounded-2xl border border-white/30 shadow">
      <div className="flex items-center gap-2 mb-3">
        <CloudSun className="text-emerald-500" />
        <h4 className="font-semibold text-slate-700">Live Weather</h4>
      </div>
      <form onSubmit={handleSearch} className="flex gap-2 mb-4">
        <input
          type="text"
          value={cityInput}
          onChange={(e) => setCityInput(e.target.value)}
          placeholder="Enter city name..."
          className="w-full px-3 py-2 border rounded-md bg-slate-50 text-sm"
        />
        <button type="submit" className="p-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700">
          <Search size={20} />
        </button>
      </form>
      <div className="min-h-[60px]">
        {loading ? (
          <div className="flex items-center gap-2 text-slate-500"><Loader2 className="animate-spin" /> <span>Loading...</span></div>
        ) : error ? (
          <div className="text-sm text-red-500">{error}</div>
        ) : weather ? (
          <div>
            <p className="text-sm text-slate-500">{currentCity}</p>
            <div className="text-3xl font-bold text-slate-800">{weather.temperature}°C</div>
            <div className="text-sm text-slate-500">Wind: {weather.windspeed} km/h</div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default WeatherBox;
