import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, TouchableOpacity, Vibration, View } from 'react-native';
import { Ionicons } from './icons';
import { T } from './ui';
import { DebateClock } from '../context/GameContext';
import { useReducedMotion } from '../hooks/device';
import { palette } from '../styles/theme';

interface DebateTimerProps {
    targetSeconds: number; // 0 = sin limite, cuenta hacia arriba
    suspended: boolean;
    clock: React.MutableRefObject<DebateClock>;
}

const EXTRA_MS = 60000;

const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

// Componente aparte para que cada segundo se repinte solo el reloj y no toda la
// pantalla de debate. Mide con la hora real: setInterval se retrasa y se congela
// con la app en segundo plano, y el debate sigue corriendo igual.
export const DebateTimer: React.FC<DebateTimerProps> = ({ targetSeconds, suspended, clock }) => {
    const isCountdown = targetSeconds > 0;
    const reducedMotion = useReducedMotion();
    const pulseAnim = useRef(new Animated.Value(1)).current;

    const totalMs = () => targetSeconds * 1000 + clock.current.extraMs;
    const readSeconds = () =>
        isCountdown
            ? Math.max(0, Math.ceil((totalMs() - clock.current.elapsedMs) / 1000))
            : Math.floor(clock.current.elapsedMs / 1000);

    const [seconds, setSeconds] = useState(readSeconds);
    const [isRunning, setIsRunning] = useState(true);
    const previousSeconds = useRef(seconds);

    const isEnded = isCountdown && seconds === 0;
    const isNearEnd = isCountdown && seconds > 0 && seconds <= 15;
    const isTicking = isRunning && !suspended && !isEnded;
    const shouldPulse = (isNearEnd || isEnded) && !reducedMotion;

    useEffect(() => {
        if (!isTicking) return;
        let last = Date.now();
        const advance = () => {
            const now = Date.now();
            clock.current.elapsedMs += now - last;
            last = now;
        };
        const id = setInterval(() => {
            advance();
            setSeconds(readSeconds());
        }, 250);
        return () => {
            clearInterval(id);
            advance();
        };
    }, [isTicking]);

    useEffect(() => {
        if (previousSeconds.current === seconds) return;
        previousSeconds.current = seconds;
        if (!isCountdown) return;
        if (seconds === 0) Vibration.vibrate([0, 150, 80, 150, 80, 300]);
        else if (seconds <= 10) Vibration.vibrate(30);
    }, [seconds, isCountdown]);

    useEffect(() => {
        if (!shouldPulse) return;
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.03, duration: 900, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
            ])
        );
        loop.start();
        return () => {
            loop.stop();
            pulseAnim.setValue(1);
        };
    }, [shouldPulse]);

    const addMinute = () => {
        clock.current.elapsedMs = Math.min(clock.current.elapsedMs, totalMs());
        clock.current.extraMs += EXTRA_MS;
        setSeconds(readSeconds());
        setIsRunning(true);
    };

    const handlePress = () => {
        Vibration.vibrate(20);
        if (isEnded) addMinute();
        else setIsRunning(running => !running);
    };

    const action = isEnded ? 'Añadir 1 minuto' : isRunning ? 'Toca para pausar' : 'Toca para reanudar';
    const paper = isEnded ? palette.navy : palette.paper;
    const ink = isEnded ? palette.paper : palette.navy;
    const remaining = isCountdown ? Math.min(1, (seconds * 1000) / totalMs()) : 0;

    return (
        <TouchableOpacity
            style={[styles.card, { backgroundColor: paper }]}
            onPress={handlePress}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={`Tiempo de debate ${formatTime(seconds)}. ${action}`}
        >
            {isEnded ? (
                <T size={18} color={ink} accessibilityLiveRegion="polite">Se acabó el tiempo</T>
            ) : null}
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <T
                    kind="display"
                    size={96}
                    color={isNearEnd ? palette.red : ink}
                    center
                    allowFontScaling={false}
                    style={styles.clock}
                >
                    {formatTime(seconds)}
                </T>
            </Animated.View>
            <View style={styles.action}>
                <Ionicons name={isEnded ? 'add' : isRunning ? 'pause' : 'play'} size={20} color={ink} />
                <T size={17} color={ink}>{action}</T>
            </View>
            {isCountdown ? (
                <View
                    style={[
                        styles.bar,
                        { width: `${remaining * 100}%` },
                    ]}
                />
            ) : null}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    card: {
        flexGrow: 1,
        minHeight: 206,
        borderRadius: 22,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    clock: { fontVariant: ['tabular-nums'] },
    action: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    bar: { position: 'absolute', left: 0, bottom: 0, height: 14, backgroundColor: palette.navy },
});
