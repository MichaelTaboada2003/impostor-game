import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, Vibration, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './icons';
import { DebateClock } from '../context/GameContext';
import { useReducedMotion } from '../hooks/device';
import { colors } from '../styles/colors';

interface DebateTimerProps {
    targetSeconds: number; // 0 = sin limite, cuenta hacia arriba
    suspended: boolean;
    clock: React.MutableRefObject<DebateClock>;
}

const EXTRA_MS = 60000;

const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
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
                Animated.timing(pulseAnim, { toValue: 1.04, duration: 900, useNativeDriver: true }),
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

    const accent = isEnded ? colors.impostor : isNearEnd ? colors.warning : colors.textPrimary;
    const action = isEnded ? 'Añadir 1 minuto' : isRunning ? 'Toca para pausar' : 'Toca para reanudar';

    return (
        <View style={styles.section}>
            <TouchableOpacity
                onPress={handlePress}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel={`Tiempo de debate ${formatTime(seconds)}. ${action}`}
            >
                <Animated.View
                    style={[
                        styles.dialOuter,
                        {
                            transform: [{ scale: pulseAnim }],
                            borderColor: isEnded
                                ? colors.impostor
                                : isNearEnd
                                ? colors.warning
                                : isRunning
                                ? colors.borderGlow
                                : colors.borderSubtle,
                        },
                    ]}
                >
                    <LinearGradient
                        colors={
                            isEnded
                                ? ['#2E0B12', '#140508']
                                : isNearEnd
                                ? ['#2E1805', '#140B02']
                                : [colors.bgElevated, colors.bgCard]
                        }
                        style={styles.dialInner}
                    >
                        <Text style={[styles.clockText, { color: accent }]} maxFontSizeMultiplier={1.2}>
                            {formatTime(seconds)}
                        </Text>
                        <View style={styles.statusPill}>
                            <Ionicons
                                name={isEnded ? 'add' : isRunning ? 'pause' : 'play'}
                                size={12}
                                color={colors.textSecondary}
                                style={{ marginRight: 4 }}
                            />
                            <Text style={styles.statusText} maxFontSizeMultiplier={1.2}>
                                {action}
                            </Text>
                        </View>
                    </LinearGradient>
                </Animated.View>
            </TouchableOpacity>
            {isEnded ? (
                <Text style={styles.endedText} accessibilityLiveRegion="polite">
                    ¡Tiempo agotado! Es hora de votar.
                </Text>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    section: {
        alignItems: 'center',
        marginVertical: 6,
    },
    dialOuter: {
        width: 170,
        height: 170,
        borderRadius: 85,
        borderWidth: 2,
        padding: 4,
    },
    dialInner: {
        flex: 1,
        borderRadius: 80,
        justifyContent: 'center',
        alignItems: 'center',
    },
    clockText: {
        fontSize: 38,
        fontWeight: '900',
        fontVariant: ['tabular-nums'],
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgGlassHover,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        marginTop: 6,
    },
    statusText: {
        fontSize: 12,
        color: colors.textSecondary,
        fontWeight: '700',
    },
    endedText: {
        marginTop: 10,
        fontSize: 13,
        fontWeight: '800',
        color: colors.impostorLight,
    },
});
