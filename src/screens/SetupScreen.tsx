import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, StyleSheet, TouchableOpacity, Vibration, View, useWindowDimensions } from 'react-native';
import * as Updates from 'expo-updates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '../components/icons';
import { Button, Card, IconButton, Mask, T } from '../components/ui';
import { useGame, maxImpostorsFor, MIN_PLAYERS, MAX_PLAYERS } from '../context/GameContext';
import { useMusic } from '../context/MusicContext';
import { useReducedMotion } from '../hooks/device';
import { palette } from '../styles/theme';
import { GameMode } from '../types/game';
import { APP_VERSION } from '../version';

// Version de la app y, si existe, identificador corto del bundle en ejecucion.
const BUILD_LABEL = (() => {
    try {
        if (__DEV__) return `v${APP_VERSION} · dev`;
        const id = (Updates.updateId || '').replace(/-/g, '');
        return id ? `v${APP_VERSION} · ${id.slice(0, 6)}` : `v${APP_VERSION}`;
    } catch {
        return `v${APP_VERSION}`;
    }
})();

const TIMER_OPTIONS = [
    { label: 'Libre', seconds: 0, spoken: 'Sin límite' },
    { label: '1', seconds: 60, spoken: '1 minuto' },
    { label: '2', seconds: 120, spoken: '2 minutos' },
    { label: '3', seconds: 180, spoken: '3 minutos' },
    { label: '5', seconds: 300, spoken: '5 minutos' },
];

const MODES: { id: GameMode; label: string }[] = [
    { id: 'classic', label: 'Clásico' },
    { id: 'undercover', label: 'Undercover' },
];

// Abanico de tres cartas que se abre al entrar.
const Fan: React.FC<{ scale: number }> = ({ scale }) => {
    const reducedMotion = useReducedMotion();
    const open = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (reducedMotion) {
            open.setValue(1);
            return;
        }
        Animated.spring(open, { toValue: 1, friction: 6, tension: 45, delay: 120, useNativeDriver: true }).start();
    }, [reducedMotion]);

    const size = { width: 132 * scale, height: 186 * scale };
    const side = (direction: 1 | -1, mask: number) => (
        <Animated.View
            style={[
                styles.fanCard,
                {
                    transform: [
                        { translateX: open.interpolate({ inputRange: [0, 1], outputRange: [0, direction * 112 * scale] }) },
                        { translateY: open.interpolate({ inputRange: [0, 1], outputRange: [0, 34 * scale] }) },
                        { rotate: open.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${direction * 22}deg`] }) },
                    ],
                },
            ]}
        >
            <Card style={[size, styles.outlined]}>
                <Mask index={mask} size={58 * scale} tint={palette.red} />
            </Card>
        </Animated.View>
    );

    return (
        <View
            style={{ height: 262 * scale, alignItems: 'center', paddingTop: 20 * scale }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            {side(-1, 0)}
            {side(1, 3)}
            <Card corner="?" cornerSize={24 * scale} style={[size, styles.outlined]}>
                <MaterialCommunityIcons name="incognito" size={82 * scale} color={palette.navy} />
            </Card>
        </View>
    );
};

interface StepperProps {
    label: string;
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
}

const Stepper: React.FC<StepperProps> = ({ label, value, min, max, onChange }) => {
    const change = (next: number) => {
        Vibration.vibrate(25);
        onChange(next);
    };
    return (
        <View style={styles.row}>
            <T size={17} style={styles.rowLabel}>{label}</T>
            <View style={styles.stepper}>
                <IconButton
                    icon="remove"
                    label={`Quitar ${label.toLowerCase()}`}
                    background={palette.soft}
                    color={palette.navy}
                    disabled={value <= min}
                    onPress={() => change(value - 1)}
                />
                <T
                    kind="display"
                    size={29}
                    center
                    style={styles.stepperValue}
                    allowFontScaling={false}
                    accessibilityLabel={`${value} ${label.toLowerCase()}`}
                    accessibilityLiveRegion="polite"
                >
                    {value}
                </T>
                <IconButton
                    icon="add"
                    label={`Añadir ${label.toLowerCase()}`}
                    disabled={value >= max}
                    onPress={() => change(value + 1)}
                />
            </View>
        </View>
    );
};

interface ChoiceProps {
    label: string;
    spoken?: string;
    selected: boolean;
    onPress: () => void;
}

const Choice: React.FC<ChoiceProps> = ({ label, spoken, selected, onPress }) => (
    <TouchableOpacity
        style={[styles.choice, selected && styles.choiceSelected]}
        onPress={() => {
            Vibration.vibrate(20);
            onPress();
        }}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={spoken ?? label}
        accessibilityState={{ selected }}
    >
        <T size={15} color={selected ? palette.paper : palette.navy} maxFontSizeMultiplier={1.1}>{label}</T>
    </TouchableOpacity>
);

interface ToggleProps {
    label: string;
    value: boolean;
    last?: boolean;
    onChange: (value: boolean) => void;
}

// Interruptor propio: el del sistema pone su color (verde en Android y web) y
// rompe las dos tintas. Toda la fila se puede tocar.
const Toggle: React.FC<ToggleProps> = ({ label, value, last = false, onChange }) => {
    const slide = useRef(new Animated.Value(value ? 1 : 0)).current;

    useEffect(() => {
        const move = Animated.timing(slide, { toValue: value ? 1 : 0, duration: 140, useNativeDriver: true });
        move.start();
        return () => move.stop();
    }, [value]);

    return (
        <TouchableOpacity
            style={[styles.row, last && styles.lastRow]}
            onPress={() => {
                Vibration.vibrate(20);
                onChange(!value);
            }}
            activeOpacity={0.75}
            accessibilityRole="switch"
            accessibilityLabel={label}
            accessibilityState={{ checked: value }}
        >
            <T size={17} style={styles.rowLabel}>{label}</T>
            <View style={[styles.track, value && styles.trackOn]}>
                <Animated.View
                    style={[
                        styles.thumb,
                        { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 26] }) }] },
                    ]}
                />
            </View>
        </TouchableOpacity>
    );
};

export const SetupScreen: React.FC<{ onNext: () => void }> = ({ onNext }) => {
    const {
        gameState,
        setNumberOfPlayers,
        setNumberOfImpostors,
        setAllowHints,
        setGameMode,
        setRoundTimerSeconds,
    } = useGame();
    const { musicOn, setMusicOn } = useMusic();
    const insets = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const { numberOfPlayers, numberOfImpostors, allowHints, gameMode, roundTimerSeconds } = gameState.config;

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} bounces={false}>
                <Fan scale={height < 740 ? 0.66 : height < 880 ? 0.85 : 1} />
                <T
                    kind="display"
                    size={height < 740 ? 38 : 48}
                    color={palette.paper}
                    center
                    style={styles.title}
                    accessibilityRole="header"
                    maxFontSizeMultiplier={1.1}
                >
                    Impostor
                </T>

                <View style={styles.sheet}>
                    <Stepper
                        label="Jugadores"
                        value={numberOfPlayers}
                        min={MIN_PLAYERS}
                        max={MAX_PLAYERS}
                        onChange={setNumberOfPlayers}
                    />
                    <Stepper
                        label="Impostores"
                        value={numberOfImpostors}
                        min={1}
                        max={maxImpostorsFor(numberOfPlayers)}
                        onChange={setNumberOfImpostors}
                    />
                    <View style={styles.row}>
                        <T size={17} style={styles.rowLabel}>Minutos</T>
                        <View style={styles.choices}>
                            {TIMER_OPTIONS.map(option => (
                                <Choice
                                    key={option.seconds}
                                    label={option.label}
                                    spoken={option.spoken}
                                    selected={roundTimerSeconds === option.seconds}
                                    onPress={() => setRoundTimerSeconds(option.seconds)}
                                />
                            ))}
                        </View>
                    </View>
                    <View style={[styles.row, styles.modeRow]}>
                        <View style={styles.modeLine}>
                            <T size={17} style={styles.rowLabel}>Modo</T>
                            <View style={styles.choices}>
                                {MODES.map(mode => (
                                    <Choice
                                        key={mode.id}
                                        label={mode.label}
                                        selected={gameMode === mode.id}
                                        onPress={() => setGameMode(mode.id)}
                                    />
                                ))}
                            </View>
                        </View>
                        <T kind="medium" size={15} color={palette.muted} style={styles.modeText}>
                            {gameMode === 'classic'
                                ? 'El impostor no ve la palabra y la deduce escuchando a los demás.'
                                : 'El infiltrado recibe una palabra parecida y cree que es tripulante.'}
                        </T>
                    </View>
                    {gameMode === 'classic' ? (
                        <Toggle label="Pista al impostor" value={allowHints} onChange={setAllowHints} />
                    ) : null}
                    <Toggle label="Música" value={musicOn} onChange={setMusicOn} last />
                    <T kind="medium" size={13} color={palette.muted} center style={styles.version}>{BUILD_LABEL}</T>
                </View>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
                <Button label="Poner nombres" tone="red" onPress={onNext} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.red },
    scroll: { flexGrow: 1 },
    fanCard: { position: 'absolute', top: 20 },
    outlined: { borderWidth: 3, borderColor: palette.red },
    title: { marginBottom: 14 },
    sheet: {
        flexGrow: 1,
        backgroundColor: palette.paper,
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    row: {
        minHeight: 60,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        borderBottomWidth: 2,
        borderBottomColor: palette.line,
    },
    lastRow: { borderBottomWidth: 0 },
    track: { width: 58, height: 32, borderRadius: 10, padding: 4, backgroundColor: palette.off },
    trackOn: { backgroundColor: palette.navy },
    thumb: { width: 24, height: 24, borderRadius: 7, backgroundColor: palette.paper },
    rowLabel: { flexShrink: 1 },
    stepper: { flexDirection: 'row', alignItems: 'center' },
    stepperValue: { width: 54 },
    choices: { flexDirection: 'row', gap: 2 },
    choice: {
        minWidth: 44,
        minHeight: 46,
        paddingHorizontal: 11,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    choiceSelected: { backgroundColor: palette.navy },
    modeRow: { flexDirection: 'column', alignItems: 'stretch', paddingTop: 10, paddingBottom: 12, gap: 4 },
    modeLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    modeText: { lineHeight: 21 },
    version: { marginTop: 'auto', paddingVertical: 8 },
    footer: { backgroundColor: palette.paper, paddingHorizontal: 20, paddingTop: 8 },
});
