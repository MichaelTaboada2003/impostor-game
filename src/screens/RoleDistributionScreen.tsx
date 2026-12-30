import React, { useState, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { ConfirmModal } from '../components/ConfirmModal';
import { Card, CardBack, Mask, Screen, T, TopBar, cornerFor } from '../components/ui';
import { useGame } from '../context/GameContext';
import { useAndroidBack, useReducedMotion } from '../hooks/device';
import { fitLine, fitSize, fonts, palette } from '../styles/theme';

interface RoleDistributionScreenProps {
    onBack: () => void;
    onComplete: () => void;
}

type CardState = 'waiting' | 'revealing' | 'revealed';

// Duracion del gesto de mantener presionado para revelar.
const HOLD_DURATION_MS = 700;
// Tras revelar, el boton de avanzar queda bloqueado este tiempo. El boton de
// avanzar se monta en la misma posicion que el de mantener presionado, asi que
// sin este bloqueo el dedo que acaba de completar el hold lo pulsa al soltar y
// salta al jugador siguiente antes de poder leer la palabra.
const ADVANCE_LOCK_MS = 1600;

export const RoleDistributionScreen: React.FC<RoleDistributionScreenProps> = ({
    onBack,
    onComplete,
}) => {
    const {
        gameState,
        nextPlayer,
        getCurrentPlayer,
        allThemes,
        resetGame,
    } = useGame();

    const [showExitModal, setShowExitModal] = useState<boolean>(false);
    const [canAdvance, setCanAdvance] = useState<boolean>(false);
    const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [cardState, setCardState] = useState<CardState>('waiting');
    const cardStateRef = useRef<CardState>('waiting');

    const holdProgress = useRef(new Animated.Value(0)).current;
    // 0 = boca abajo, 1 = boca arriba. Se voltea estrechando la carta hasta
    // desaparecer y ensanchando la otra cara: rotateY recorta mal en Android.
    const flip = useRef(new Animated.Value(0)).current;

    const reducedMotion = useReducedMotion();
    const { width, height } = useWindowDimensions();
    const currentPlayer = getCurrentPlayer();
    const isUndercoverMode = gameState.config.gameMode === 'undercover';
    const theme = allThemes.find(t => t.id === gameState.config.themeId);
    const hasHints = !theme?.noHints && (gameState.config.allowHints ?? true);

    const resetToWaiting = () => {
        cardStateRef.current = 'waiting';
        setCardState('waiting');
        setCanAdvance(false);
        if (advanceTimer.current) {
            clearTimeout(advanceTimer.current);
            advanceTimer.current = null;
        }
        flip.stopAnimation();
        flip.setValue(0);
        holdProgress.setValue(0);
    };

    useEffect(() => {
        resetToWaiting();
    }, [gameState.currentPlayerIndex]);

    useEffect(() => () => {
        if (advanceTimer.current) {
            clearTimeout(advanceTimer.current);
        }
    }, []);

    const startHold = () => {
        if (cardStateRef.current === 'revealed') return;

        cardStateRef.current = 'revealing';
        setCardState('revealing');
        Vibration.vibrate(20);

        Animated.timing(holdProgress, {
            toValue: 1,
            duration: HOLD_DURATION_MS,
            useNativeDriver: false,
        }).start(({ finished }) => {
            if (finished && cardStateRef.current === 'revealing') {
                revealCard();
            }
        });
    };

    const cancelHold = () => {
        // Si ya se reveló la carta, soltar el dedo NO debe resetear la carta
        if (cardStateRef.current === 'revealed') return;

        cardStateRef.current = 'waiting';
        holdProgress.stopAnimation();
        holdProgress.setValue(0);
        setCardState('waiting');
    };

    const revealCard = () => {
        cardStateRef.current = 'revealed';
        setCardState('revealed');

        setCanAdvance(false);
        if (advanceTimer.current) {
            clearTimeout(advanceTimer.current);
        }
        advanceTimer.current = setTimeout(() => {
            setCanAdvance(true);
            advanceTimer.current = null;
        }, ADVANCE_LOCK_MS);

        if (reducedMotion) flip.setValue(1);
        else Animated.timing(flip, { toValue: 1, duration: 420, useNativeDriver: true }).start();

        // Misma vibracion para todos: una distinta delataba al impostor.
        Vibration.vibrate(60);
    };

    const handleNext = () => {
        // La ref cambia al instante y el estado no: sin ella, un doble toque
        // avanzaba dos veces y dejaba a un jugador sin ver su palabra.
        if (!canAdvance || cardStateRef.current !== 'revealed') return;
        Vibration.vibrate(20);
        const isLastPlayer = gameState.currentPlayerIndex === gameState.players.length - 1;
        if (isLastPlayer) {
            cardStateRef.current = 'waiting';
            onComplete();
        } else {
            resetToWaiting();
            nextPlayer();
        }
    };

    const handleOpenExitModal = () => {
        Vibration.vibrate(15);
        setShowExitModal(true);
    };

    useAndroidBack(handleOpenExitModal);

    const handleChangeTheme = () => {
        setShowExitModal(false);
        onBack();
    };

    const handleResetAll = () => {
        setShowExitModal(false);
        resetGame();
    };

    const progressWidth = holdProgress.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '100%'],
    });

    if (!currentPlayer) return null;

    // Las dos caras posibles tienen la misma forma y los mismos colores: de reojo
    // no se distingue a un impostor de un tripulante.
    const isClassicImpostor = currentPlayer.isImpostor && !isUndercoverMode;
    const hint = isClassicImpostor && hasHints ? currentPlayer.hint : '';
    const face = isClassicImpostor
        ? {
              role: 'Eres el impostor',
              intro: hint ? 'No sabes la palabra. Tu pista:' : 'No sabes la palabra',
              word: hint || '???',
              advice: 'Disimula y descubre qué es',
          }
        : {
              role: 'Eres tripulante',
              intro: isUndercoverMode ? 'Tu palabra es' : 'La palabra es',
              word: currentPlayer.word || gameState.secretWord,
              advice: 'Da pistas sin regalar la palabra',
          };
    // Boca abajo la carta va en blanco: al pasar de jugador no puede asomar la
    // palabra siguiente ni un instante.
    const isFaceDown = cardState === 'waiting';
    const isShort = height < 720;
    const cardTextWidth = Math.min(width - 40, 420) - 48;

    return (
        <Screen>
            <ConfirmModal
                visible={showExitModal}
                title="¿Salir del reparto?"
                message="Los roles de esta partida se pierden. Los nombres y ajustes se conservan."
                actions={[
                    { label: 'Cambiar baraja', tone: 'primary', onPress: handleChangeTheme },
                    { label: 'Volver al inicio', tone: 'danger', onPress: handleResetAll },
                ]}
                cancelLabel="Seguir repartiendo"
                onCancel={() => setShowExitModal(false)}
            />

            <View style={styles.content}>
                <TopBar label="Salir" icon="close" onPress={handleOpenExitModal}>
                    <T color={palette.paper}>
                        Carta {gameState.currentPlayerIndex + 1} de {gameState.players.length}
                    </T>
                </TopBar>

                <View style={styles.player}>
                    <T
                        kind="display"
                        size={fitLine(currentPlayer.name, width - 48, isShort ? 34 : 42, 20)}
                        color={palette.paper}
                        center
                        numberOfLines={1}
                        accessibilityRole="header"
                    >
                        {currentPlayer.name}
                    </T>
                    <T kind="medium" size={17} color={palette.paper} center>
                        {cardState === 'waiting' && 'Que nadie más vea la pantalla'}
                        {cardState === 'revealing' && 'No sueltes todavía'}
                        {cardState === 'revealed' && 'Memoriza tu carta'}
                    </T>
                </View>

                <View style={styles.table}>
                    <Animated.View
                        accessibilityElementsHidden={cardState === 'revealed'}
                        importantForAccessibility={cardState === 'revealed' ? 'no-hide-descendants' : 'yes'}
                        style={[
                            styles.side,
                            {
                                opacity: flip.interpolate({ inputRange: [0, 0.5, 0.51, 1], outputRange: [1, 1, 0, 0] }),
                                transform: [
                                    { scaleX: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.02, 0.02] }) },
                                ],
                            },
                        ]}
                    >
                        <Pressable
                            style={styles.flex}
                            onPressIn={startHold}
                            onPressOut={cancelHold}
                            disabled={cardState === 'revealed'}
                            accessibilityRole="button"
                            accessibilityLabel="Carta boca abajo. Mantén presionado para voltearla"
                        >
                            <CardBack style={styles.flex} emblem={isShort ? 112 : 148}>
                                <Animated.View style={[styles.hold, { width: progressWidth }]} />
                            </CardBack>
                        </Pressable>
                    </Animated.View>

                    <Animated.View
                        pointerEvents="none"
                        accessibilityElementsHidden={cardState !== 'revealed'}
                        importantForAccessibility={cardState === 'revealed' ? 'yes' : 'no-hide-descendants'}
                        style={[
                            styles.side,
                            {
                                opacity: flip.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [0, 0, 1, 1] }),
                                transform: [
                                    { scaleX: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.02, 0.02, 1] }) },
                                ],
                            },
                        ]}
                    >
                        <Card
                            corner={cornerFor(currentPlayer.name, currentPlayer.id)}
                            cornerSize={isShort ? 26 : 34}
                            style={styles.face}
                        >
                            <Mask index={currentPlayer.id} size={isShort ? 72 : 132} />
                            <T size={isShort ? 19 : 22} center>{isFaceDown ? ' ' : face.role}</T>
                            <View style={styles.word}>
                                <T kind="medium" center>{isFaceDown ? ' ' : face.intro}</T>
                                <T
                                    kind="display"
                                    size={fitSize(face.word, cardTextWidth, isShort ? 40 : 54, 20)}
                                    center
                                    maxFontSizeMultiplier={1}
                                >
                                    {isFaceDown ? ' ' : face.word}
                                </T>
                            </View>
                            <T kind="medium" center>{isFaceDown ? ' ' : face.advice}</T>
                        </Card>
                    </Animated.View>
                </View>

                {/* Estructura deliberadamente minima, igual a la version de abril que
                    funcionaba: fondo solido y UN SOLO <Text> como hijo directo, siempre
                    montado. En el dispositivo se pintaba el fondo del boton pero NINGUNO
                    de sus hijos, asi que no se usa aqui el Button compartido. */}
                <View style={styles.bottomBar}>
                    <Pressable
                        style={[
                            styles.bottomBtn,
                            cardState === 'revealed' && !canAdvance ? styles.bottomBtnLocked : styles.bottomBtnActive,
                        ]}
                        onPressIn={cardState !== 'revealed' ? startHold : undefined}
                        onPressOut={cardState !== 'revealed' ? cancelHold : undefined}
                        onPress={cardState === 'revealed' ? handleNext : undefined}
                        disabled={cardState === 'revealed' && !canAdvance}
                        accessibilityRole="button"
                    >
                        <Text style={styles.bottomBtnText} maxFontSizeMultiplier={1.2}>
                            {cardState === 'waiting'
                                ? 'Mantén para voltear'
                                : cardState === 'revealing'
                                    ? 'Volteando...'
                                    : !canAdvance
                                        ? 'Memoriza tu carta'
                                        : gameState.currentPlayerIndex === gameState.players.length - 1
                                            ? 'Empezar el debate'
                                            : 'Pasar el teléfono'}
                        </Text>
                    </Pressable>
                </View>
            </View>
        </Screen>
    );
};

const styles = StyleSheet.create({
    flex: { flex: 1 },
    content: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
    player: { gap: 4, paddingTop: 6, paddingBottom: 16 },
    table: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center' },
    side: { ...StyleSheet.absoluteFillObject },
    face: { flex: 1, borderRadius: 22, paddingHorizontal: 24, gap: 16 },
    word: { gap: 4, alignSelf: 'stretch' },
    hold: { position: 'absolute', left: 0, bottom: 0, height: 16, backgroundColor: palette.red },
    bottomBar: {
        paddingTop: 18,
        paddingBottom: 16,
        // Blindaje: sin esto la barra puede quedar comprimida o empujada fuera de
        // pantalla en telefonos bajos, ocultando el boton de avanzar.
        flexShrink: 0,
    },
    bottomBtn: {
        borderRadius: 14,
        // Altura propia: no depende del texto para existir.
        minHeight: 60,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
    },
    bottomBtnActive: { backgroundColor: palette.navy },
    bottomBtnLocked: { backgroundColor: palette.redDark },
    bottomBtnText: { fontFamily: fonts.display, fontSize: 19, color: palette.paper, textAlign: 'center' },
});
