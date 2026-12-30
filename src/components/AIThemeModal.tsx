import React, { useState, useEffect, useRef } from 'react';
import { Alert, Animated, ScrollView, StyleSheet, TextInput, TouchableOpacity, Vibration, View } from 'react-native';
import { Sheet } from './Sheet';
import { Button, Card, CardBack, T } from './ui';
import { useReducedMotion } from '../hooks/device';
import { aiThemeService } from '../services/aiThemeService';
import { fitSize, fonts, palette } from '../styles/theme';
import { Theme } from '../types/game';

interface AIThemeModalProps {
    visible: boolean;
    onClose: () => void;
    onThemeCreatedAndSelect: (theme: Theme) => void;
    // Se cerro el generador sin jugar: la tematica se conserva para otra partida
    onThemeSaved: (theme: Theme) => void;
}

const LOADING_MESSAGES = [
    'Pensando en tu tema',
    'Eligiendo las palabras',
    'Escribiendo las pistas',
    'Barajando las cartas',
];

const VIBES = [
    { key: 'casual', label: 'Casual' },
    { key: 'experto', label: 'Experto' },
    { key: 'picante', label: 'Fiesta' },
    { key: 'familiar', label: 'Familiar' },
] as const;

const WORD_COUNTS = [12, 18, 24];

export const AIThemeModal: React.FC<AIThemeModalProps> = ({
    visible,
    onClose,
    onThemeCreatedAndSelect,
    onThemeSaved,
}) => {
    const [topic, setTopic] = useState('');
    const [vibe, setVibe] = useState<(typeof VIBES)[number]['key']>('casual');
    const [wordCount, setWordCount] = useState(18);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);
    const [generatedTheme, setGeneratedTheme] = useState<Theme | null>(null);

    const shuffleAnim = useRef(new Animated.Value(0)).current;
    const reducedMotion = useReducedMotion();
    const request = useRef<AbortController | null>(null);

    useEffect(() => () => request.current?.abort(), []);

    useEffect(() => {
        if (!isLoading) return;

        const interval = setInterval(() => {
            setLoadingMsgIndex(prev => (prev + 1) % LOADING_MESSAGES.length);
        }, 1800);

        // El bucle se guarda para pararlo: si no, seguia corriendo al terminar.
        const shuffle = Animated.loop(
            Animated.sequence([
                Animated.timing(shuffleAnim, { toValue: 1, duration: 420, useNativeDriver: true }),
                Animated.timing(shuffleAnim, { toValue: -1, duration: 840, useNativeDriver: true }),
                Animated.timing(shuffleAnim, { toValue: 0, duration: 420, useNativeDriver: true }),
            ])
        );
        if (!reducedMotion) shuffle.start();

        return () => {
            clearInterval(interval);
            shuffle.stop();
            shuffleAnim.setValue(0);
        };
    }, [isLoading, reducedMotion]);

    const handleGenerate = async () => {
        const query = topic.trim();
        if (!query || isLoading) return;

        const controller = new AbortController();
        request.current = controller;
        setIsLoading(true);
        setLoadingMsgIndex(0);

        try {
            const theme = await aiThemeService.generateTheme({
                topic: query,
                vibe,
                wordCount,
                signal: controller.signal,
            });
            // Se cerro el generador mientras respondia: el resultado ya no interesa
            if (controller.signal.aborted) return;
            Vibration.vibrate([0, 100, 50, 150]);
            setGeneratedTheme(theme);
        } catch (error: any) {
            if (controller.signal.aborted) return;
            Alert.alert(
                'No se pudo crear la temática',
                error?.message || 'Inténtalo otra vez en un momento.'
            );
        } finally {
            if (request.current === controller) {
                request.current = null;
                setIsLoading(false);
            }
        }
    };

    const resetAndClose = () => {
        request.current?.abort();
        request.current = null;
        setTopic('');
        setGeneratedTheme(null);
        setIsLoading(false);
        onClose();
    };

    const handleUseTheme = () => {
        if (!generatedTheme) return;
        Vibration.vibrate(20);
        onThemeCreatedAndSelect(generatedTheme);
        resetAndClose();
    };

    const handleClose = () => {
        if (generatedTheme && !isLoading) onThemeSaved(generatedTheme);
        resetAndClose();
    };

    const shuffled = (direction: 1 | -1) => ({
        transform: [
            { translateX: shuffleAnim.interpolate({ inputRange: [-1, 1], outputRange: [-46 * direction, 46 * direction] }) },
            { rotate: shuffleAnim.interpolate({ inputRange: [-1, 1], outputRange: [`${-9 * direction}deg`, `${9 * direction}deg`] }) },
        ],
    });

    return (
        <Sheet visible={visible} title="Comodín" subtitle="Escribe un tema y la IA crea la baraja" onClose={handleClose}>
            {isLoading ? (
                <View style={styles.center}>
                    <View style={styles.shuffle}>
                        <Animated.View style={[styles.shuffleCard, shuffled(1)]}><CardBack style={styles.back} /></Animated.View>
                        <Animated.View style={[styles.shuffleCard, shuffled(-1)]}><CardBack style={styles.back} /></Animated.View>
                    </View>
                    <T kind="display" size={22} center accessibilityLiveRegion="polite">{LOADING_MESSAGES[loadingMsgIndex]}</T>
                    <T kind="medium" color={palette.muted} center>Suele tardar unos segundos</T>
                </View>
            ) : generatedTheme ? (
                <View style={styles.center}>
                    <Card corner={String(generatedTheme.words.length)} style={styles.ready}>
                        <T size={62} allowFontScaling={false}>{generatedTheme.icon}</T>
                        <T kind="display" size={fitSize(generatedTheme.name, 184, 24, 14)} color={palette.paper} center numberOfLines={3}>
                            {generatedTheme.name}
                        </T>
                    </Card>
                    <T kind="medium" center style={styles.note}>
                        {generatedTheme.words.length} palabras listas y ocultas, para que nadie juegue con ventaja. Si cierras, queda en Mis temas.
                    </T>
                </View>
            ) : (
                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={styles.form}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.field}>
                        <T size={17}>Tema</T>
                        <TextInput
                            style={styles.input}
                            placeholder="Ej. Reggaeton 2000s, Marvel"
                            placeholderTextColor={palette.muted}
                            selectionColor={palette.red}
                            value={topic}
                            onChangeText={setTopic}
                            maxLength={60}
                            returnKeyType="done"
                            onSubmitEditing={handleGenerate}
                            accessibilityLabel="Tema de la baraja"
                        />
                    </View>
                    <View style={styles.field}>
                        <T size={17}>Tono</T>
                        <View style={styles.options}>
                            {VIBES.map(item => (
                                <Option key={item.key} label={item.label} wide selected={vibe === item.key} onPress={() => setVibe(item.key)} />
                            ))}
                        </View>
                    </View>
                    <View style={styles.field}>
                        <T size={17}>Palabras</T>
                        <View style={styles.options}>
                            {WORD_COUNTS.map(count => (
                                <Option key={count} label={String(count)} selected={wordCount === count} onPress={() => setWordCount(count)} />
                            ))}
                        </View>
                    </View>
                </ScrollView>
            )}

            {generatedTheme && !isLoading ? (
                <View style={styles.actions}>
                    <Button label="Otra versión" tone="soft" small style={styles.again} onPress={handleGenerate} />
                    <Button label="Jugar ahora" tone="red" style={styles.play} onPress={handleUseTheme} />
                </View>
            ) : (
                <Button
                    label={isLoading ? 'Creando la baraja' : 'Crear baraja'}
                    tone="red"
                    onPaper
                    disabled={isLoading || !topic.trim()}
                    onPress={handleGenerate}
                />
            )}
        </Sheet>
    );
};

const Option: React.FC<{ label: string; selected: boolean; wide?: boolean; onPress: () => void }> = ({
    label,
    selected,
    wide,
    onPress,
}) => (
    <TouchableOpacity
        style={[styles.option, wide && styles.optionWide, selected && styles.optionSelected]}
        onPress={onPress}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityState={{ selected }}
    >
        <T color={selected ? palette.paper : palette.navy}>{label}</T>
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    flex: { flex: 1 },
    form: { gap: 24, paddingBottom: 20 },
    field: { gap: 10 },
    input: {
        minHeight: 56,
        borderRadius: 12,
        backgroundColor: palette.soft,
        paddingHorizontal: 16,
        fontFamily: fonts.bold,
        fontSize: 17,
        color: palette.navy,
    },
    options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    option: {
        flexGrow: 1,
        flexBasis: '28%',
        minHeight: 50,
        borderRadius: 12,
        backgroundColor: palette.soft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    optionWide: { flexBasis: '45%' },
    optionSelected: { backgroundColor: palette.navy },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
    shuffle: { width: 260, height: 220, alignItems: 'center', justifyContent: 'center' },
    shuffleCard: { position: 'absolute' },
    back: { width: 128, height: 184 },
    ready: { width: 216, height: 300, backgroundColor: palette.navy, gap: 14, paddingHorizontal: 14 },
    note: { lineHeight: 23, maxWidth: 300 },
    actions: { flexDirection: 'row', gap: 10 },
    again: { flex: 1, minHeight: 60, borderRadius: 14 },
    play: { flex: 1.4 },
});
