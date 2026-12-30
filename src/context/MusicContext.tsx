import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { storageService } from '../services/storageService';

const VOLUME = 0.45;

interface MusicContextType {
    musicOn: boolean;
    setMusicOn: (on: boolean) => void;
}

const MusicContext = createContext<MusicContextType>({ musicOn: false, setMusicOn: () => {} });

export const useMusic = () => useContext(MusicContext);

// Musica de fondo en bucle durante toda la app. Suena junto a la de otras apps en
// vez de cortarla, y calla al salir a segundo plano.
export const MusicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const player = useAudioPlayer(require('../../assets/audio/misterio.m4a'));
    // null = todavia no se sabe que eligio el usuario: no suena nada hasta leerlo
    const [musicOn, setOn] = useState<boolean | null>(null);
    const [isActive, setIsActive] = useState(AppState.currentState !== 'background');

    useEffect(() => {
        let mounted = true;
        setAudioModeAsync({
            playsInSilentMode: true,
            shouldPlayInBackground: false,
            interruptionMode: 'mixWithOthers',
        }).catch(() => {});
        storageService
            .getMusicOn()
            .catch(() => true)
            .then(saved => mounted && setOn(current => current ?? saved));
        const subscription = AppState.addEventListener('change', state => setIsActive(state === 'active'));
        return () => {
            mounted = false;
            subscription.remove();
        };
    }, []);

    useEffect(() => {
        player.loop = true;
        player.volume = VOLUME;
        if (musicOn && isActive) player.play();
        else player.pause();
    }, [player, musicOn, isActive]);

    const setMusicOn = (on: boolean) => {
        setOn(on);
        storageService.saveMusicOn(on);
    };

    return <MusicContext.Provider value={{ musicOn: musicOn ?? true, setMusicOn }}>{children}</MusicContext.Provider>;
};
