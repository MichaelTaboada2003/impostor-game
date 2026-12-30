import React, { useRef, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    Vibration,
    View,
    useWindowDimensions,
} from 'react-native';
import { Button, Card, Mask, Screen, T, TopBar, cornerFor } from '../components/ui';
import { SavedGroupsModal } from '../components/SavedGroupsModal';
import { useGame, defaultPlayerName, isDefaultPlayerName } from '../context/GameContext';
import { useAndroidBack } from '../hooks/device';
import { fitLine, fonts, palette } from '../styles/theme';

interface PlayerNamesScreenProps {
    onBack: () => void;
    onNext: () => void;
}

const GAP = 14;
const PADDING = 20;
const TILT = ['-1.6deg', '1.3deg', '1.2deg', '-1.5deg'];

// Un nombre larguisimo no cabe en Alfa Slab a tamano legible: pasa a Archivo, mas
// estrecha. Un TextInput no se encoge solo como un Text.
const nameStyle = (name: string, width: number) => {
    const size = fitLine(name, width, 19, 0);
    return size >= 13 ? { fontSize: size } : { fontSize: 13, fontFamily: fonts.bold, paddingHorizontal: 4 };
};

export const PlayerNamesScreen: React.FC<PlayerNamesScreenProps> = ({ onBack, onNext }) => {
    const { gameState, playerNames, setPlayerName, savedGroups, saveCurrentGroup, loadGroup, updateGroup, deleteGroup } =
        useGame();
    const { numberOfPlayers } = gameState.config;
    const { width, height } = useWindowDimensions();
    const [showGroups, setShowGroups] = useState(false);
    const [focused, setFocused] = useState<number | null>(null);
    const inputs = useRef<(TextInput | null)[]>([]);

    useAndroidBack(onBack);

    // Un nombre vacio se juega como "Jugador N", asi que solo bloquean los
    // repetidos: con dos iguales no se sabe a quien se esta votando.
    const finalNames = Array.from({ length: numberOfPlayers }, (_, i) =>
        (playerNames[i]?.trim() || defaultPlayerName(i)).toLowerCase()
    );
    const isRepeated = (index: number) =>
        finalNames.indexOf(finalNames[index]) !== finalNames.lastIndexOf(finalNames[index]);
    const hasRepeated = new Set(finalNames).size !== finalNames.length;

    const columns = Math.max(2, Math.floor((width - PADDING * 2 + GAP) / (190 + GAP)));
    const cardWidth = Math.floor((width - PADDING * 2 - GAP * (columns - 1)) / columns);
    const roomy = numberOfPlayers <= 4 && height >= 740;
    const cardHeight = roomy ? Math.min(246, (height - 350) / 2) : 164;
    const maskSize = roomy ? 86 : 62;

    return (
        <Screen>
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <View style={styles.header}>
                    <TopBar label="Atrás" onPress={onBack}>
                        <Button
                            small
                            label={savedGroups.length > 0 ? `Grupos guardados (${savedGroups.length})` : 'Grupos guardados'}
                            onPress={() => {
                                Vibration.vibrate(15);
                                setShowGroups(true);
                            }}
                        />
                    </TopBar>
                    <T kind="display" size={34} color={palette.paper} accessibilityRole="header">La mesa</T>
                    <T kind="medium" color={palette.paper}>Toca una carta para cambiar el nombre</T>
                </View>

                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={styles.grid}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {finalNames.map((_, index) => {
                        const name = playerNames[index] ?? '';
                        const repeated = isRepeated(index);
                        // La carta se endereza mientras se escribe en ella
                        const tilt = focused === index ? '0deg' : TILT[index % TILT.length];
                        return (
                            <Pressable
                                key={index}
                                onPress={() => inputs.current[index]?.focus()}
                                accessible={false}
                                style={{ width: cardWidth, transform: [{ rotate: tilt }] }}
                            >
                                <Card
                                    corner={cornerFor(name, index)}
                                    cornerSize={roomy ? 26 : 20}
                                    style={[
                                        { height: cardHeight },
                                        (repeated || focused === index) && styles.cardMarked,
                                    ]}
                                >
                                    <Mask index={index} size={maskSize} />
                                    <TextInput
                                        ref={ref => { inputs.current[index] = ref; }}
                                        style={[
                                            styles.input,
                                            nameStyle(name || defaultPlayerName(index), cardWidth - 28),
                                        ]}
                                        value={name}
                                        onChangeText={text => setPlayerName(index, text)}
                                        onFocus={() => setFocused(index)}
                                        onBlur={() => setFocused(current => (current === index ? null : current))}
                                        selectTextOnFocus={isDefaultPlayerName(name)}
                                        placeholder={defaultPlayerName(index)}
                                        placeholderTextColor={palette.muted}
                                        selectionColor={palette.red}
                                        returnKeyType={index < numberOfPlayers - 1 ? 'next' : 'done'}
                                        onSubmitEditing={() => inputs.current[index + 1]?.focus()}
                                        maxLength={20}
                                        autoCapitalize="words"
                                        maxFontSizeMultiplier={1.1}
                                        accessibilityLabel={`Nombre del jugador ${index + 1}`}
                                    />
                                    {repeated ? (
                                        <T size={14} color={palette.red} style={styles.repeated}>Repetido</T>
                                    ) : null}
                                </Card>
                            </Pressable>
                        );
                    })}
                </ScrollView>

                <View style={styles.footer}>
                    <Button
                        label={hasRepeated ? 'Hay nombres repetidos' : 'Elegir baraja'}
                        disabled={hasRepeated}
                        onPress={onNext}
                    />
                </View>
            </KeyboardAvoidingView>

            <SavedGroupsModal
                visible={showGroups}
                savedGroups={savedGroups}
                currentNames={playerNames.slice(0, numberOfPlayers)}
                onClose={() => setShowGroups(false)}
                onSelectGroup={loadGroup}
                onSaveGroup={saveCurrentGroup}
                onUpdateGroup={updateGroup}
                onDeleteGroup={deleteGroup}
            />
        </Screen>
    );
};

const styles = StyleSheet.create({
    flex: { flex: 1 },
    header: { paddingHorizontal: PADDING, paddingTop: 12, paddingBottom: 10, gap: 4 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: PADDING, paddingVertical: 8 },
    cardMarked: { borderWidth: 4, borderColor: palette.navy },
    input: {
        width: '100%',
        minHeight: 48,
        paddingHorizontal: 10,
        paddingVertical: 4,
        textAlign: 'center',
        fontFamily: fonts.display,
        color: palette.navy,
    },
    repeated: { position: 'absolute', bottom: 12 },
    footer: { paddingHorizontal: PADDING, paddingTop: 10, paddingBottom: 16 },
});
