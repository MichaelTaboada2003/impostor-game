import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    ScrollView,
    Animated,
    KeyboardAvoidingView,
    Platform,
    Vibration,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../components/icons';
import { useGame, defaultPlayerName, isDefaultPlayerName } from '../context/GameContext';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { SavedGroupsModal } from '../components/SavedGroupsModal';
import { colors, gradients } from '../styles/colors';
import { PlayerGroup } from '../types/game';
import { useAndroidBack } from '../hooks/device';

interface PlayerNamesScreenProps {
    onBack: () => void;
    onNext: () => void;
}

export const PlayerNamesScreen: React.FC<PlayerNamesScreenProps> = ({
    onBack,
    onNext,
}) => {
    const {
        gameState,
        playerNames,
        setPlayerName,
        savedGroups,
        saveCurrentGroup,
        loadGroup,
        updateGroup,
        deleteGroup,
    } = useGame();

    const [showGroupsModal, setShowGroupsModal] = useState(false);
    const { numberOfPlayers } = gameState.config;

    useAndroidBack(onBack);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const headerAnim = useRef(new Animated.Value(-15)).current;
    const inputRefs = useRef<(TextInput | null)[]>([]);

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.spring(headerAnim, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true }),
        ]).start();
    }, []);

    const handleNameChange = (index: number, name: string) => {
        setPlayerName(index, name);
    };

    const focusNextInput = (currentIndex: number) => {
        if (currentIndex < numberOfPlayers - 1) {
            inputRefs.current[currentIndex + 1]?.focus();
        }
    };

    // Un nombre vacio se juega como "Jugador N", asi que solo bloquean los
    // repetidos: con dos iguales no se sabe a quien se esta votando.
    const finalNames = Array.from({ length: numberOfPlayers }, (_, i) =>
        (playerNames[i]?.trim() || defaultPlayerName(i)).toLowerCase()
    );
    const isRepeated = (index: number) => finalNames.indexOf(finalNames[index]) !== finalNames.lastIndexOf(finalNames[index]);
    const hasRepeated = new Set(finalNames).size !== finalNames.length;

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={gradients.appBackground}
                style={StyleSheet.absoluteFillObject}
            />

            <KeyboardAvoidingView
                style={styles.keyboardView}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                {/* Header */}
                <Animated.View
                    style={[
                        styles.header,
                        { opacity: fadeAnim, transform: [{ translateY: headerAnim }] },
                    ]}
                >
                    <View style={styles.topNavRow}>
                        <TouchableOpacity accessibilityRole="button" style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
                            <Ionicons name="arrow-back" size={20} color={colors.textSecondary} />
                            <Text style={styles.backButtonText}>Atrás</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            accessibilityRole="button"
                            style={styles.groupsTriggerBtn}
                            onPress={() => {
                                Vibration.vibrate(15);
                                setShowGroupsModal(true);
                            }}
                            activeOpacity={0.75}
                        >
                            <Ionicons name="people-outline" size={16} color={colors.primaryLight} style={{ marginRight: 4 }} />
                            <Text style={styles.groupsTriggerText}>Plantillas ({savedGroups.length})</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.titleSection}>
                        <Text style={styles.title}>Nombres de Jugadores</Text>
                        <Text style={styles.subtitle}>
                            En este orden se pasarán el teléfono
                        </Text>
                    </View>
                </Animated.View>

                {/* Inputs List */}
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {Array.from({ length: numberOfPlayers }, (_, index) => {
                        const name = playerNames[index] ?? '';
                        const repeated = isRepeated(index);

                        return (
                            <View key={index} style={[styles.inputCard, repeated && styles.inputCardError]}>
                                <PlayerAvatar name={name} index={index} />

                                <View style={styles.inputWrapper}>
                                    <TextInput
                                        ref={ref => { inputRefs.current[index] = ref; }}
                                        style={styles.textInput}
                                        value={name}
                                        selectTextOnFocus={isDefaultPlayerName(name)}
                                        accessibilityLabel={`Nombre del jugador ${index + 1}`}
                                        onChangeText={(text) => handleNameChange(index, text)}
                                        placeholder={defaultPlayerName(index)}
                                        placeholderTextColor={colors.textMuted}
                                        returnKeyType={index < numberOfPlayers - 1 ? 'next' : 'done'}
                                        onSubmitEditing={() => focusNextInput(index)}
                                        maxLength={20}
                                        autoCapitalize="words"
                                    />
                                </View>

                                {repeated ? <Text style={styles.repeatedText}>Repetido</Text> : null}
                            </View>
                        );
                    })}
                </ScrollView>

                {/* Fixed Bottom CTA Bar */}
                <View style={styles.bottomBar}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        style={[
                            styles.continueButton,
                            hasRepeated && styles.continueButtonDisabled,
                        ]}
                        onPress={onNext}
                        disabled={hasRepeated}
                        activeOpacity={0.85}
                    >
                        <LinearGradient
                            colors={
                                hasRepeated
                                    ? ['#232635', '#1B1E2B']
                                    : ['#7952FF', '#9D7DFF']
                            }
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.continueGradient}
                        >
                            <Text
                                style={[
                                    styles.continueText,
                                    hasRepeated && styles.continueTextDisabled,
                                ]}
                            >
                                {hasRepeated ? 'Cambia los nombres repetidos' : 'Elegir Temática'}
                            </Text>
                            {hasRepeated ? null : (
                                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 8 }} />
                            )}
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>

            {/* Saved Groups Modal */}
            <SavedGroupsModal
                visible={showGroupsModal}
                savedGroups={savedGroups}
                currentNames={playerNames.slice(0, numberOfPlayers)}
                onClose={() => setShowGroupsModal(false)}
                onSelectGroup={(g: PlayerGroup) => loadGroup(g)}
                onSaveGroup={(name: string) => saveCurrentGroup(name)}
                onUpdateGroup={(g: PlayerGroup) => updateGroup(g)}
                onDeleteGroup={(id: string) => deleteGroup(id)}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.bgDeep,
    },
    keyboardView: {
        flex: 1,
    },
    header: {
        paddingTop: 12,
        paddingHorizontal: 20,
        paddingBottom: 12,
    },
    topNavRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 4,
    },
    backButtonText: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.textSecondary,
    },
    groupsTriggerBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgElevated,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    groupsTriggerText: {
        color: colors.primaryLight,
        fontSize: 12,
        fontWeight: '800',
    },
    titleSection: {
        gap: 2,
    },
    title: {
        fontSize: 24,
        fontWeight: '900',
        color: colors.textPrimary,
        letterSpacing: 0.3,
    },
    subtitle: {
        fontSize: 12,
        color: colors.textMuted,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 24,
        gap: 8,
    },
    inputCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgCard,
        borderRadius: 16,
        padding: 6,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        gap: 10,
    },
    inputCardError: {
        borderColor: colors.warning,
    },
    repeatedText: {
        fontSize: 12,
        fontWeight: '800',
        color: colors.warning,
        marginRight: 10,
    },
    inputWrapper: {
        flex: 1,
    },
    textInput: {
        height: 46,
        color: colors.textPrimary,
        fontSize: 15,
        fontWeight: '700',
    },
    bottomBar: {
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 16,
        backgroundColor: 'rgba(7, 8, 12, 0.95)',
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },
    continueButton: {
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
        elevation: 6,
    },
    continueButtonDisabled: {
        shadowOpacity: 0,
        elevation: 0,
    },
    continueGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
    },
    continueText: {
        fontSize: 16,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 0.5,
    },
    continueTextDisabled: {
        color: colors.textMuted,
    },
});
