
import { useState, useRef, useCallback } from 'react';

export const useMediaRecorder = () => {
    const [isRecording, setIsRecording] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            audioChunksRef.current = [];

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            recorder.start();
            setIsRecording(true);
        } catch (error) {
            console.error("Microphone access error:", error);
            alert("Microphone access was denied or is unavailable. Please check your browser settings.");
            throw error;
        }
    }, []);

    const stopRecording = useCallback((): Promise<Blob> => {
        return new Promise((resolve) => {
            if (mediaRecorderRef.current && isRecording) {
                mediaRecorderRef.current.onstop = () => {
                    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                    mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());
                    setIsRecording(false);
                    resolve(audioBlob);
                };
                mediaRecorderRef.current.stop();
            }
        });
    }, [isRecording]);
    
    return { isRecording, startRecording, stopRecording };
};
