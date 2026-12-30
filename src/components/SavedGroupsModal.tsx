import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, TextInput, Vibration, View } from 'react-native';
import { Sheet } from './Sheet';
import { Button, IconButton, LinkButton, T } from './ui';
import { fonts, palette } from '../styles/theme';
import { PlayerGroup } from '../types/game';

interface SavedGroupsModalProps {
    visible: boolean;
    savedGroups: PlayerGroup[];
    currentNames: string[];
    onClose: () => void;
    onSelectGroup: (group: PlayerGroup) => void;
    onSaveGroup: (name: string) => void;
    onUpdateGroup: (group: PlayerGroup) => void;
    onDeleteGroup: (groupId: string) => void;
}

export const SavedGroupsModal: React.FC<SavedGroupsModalProps> = ({
    visible,
    savedGroups,
    currentNames,
    onClose,
    onSelectGroup,
    onSaveGroup,
    onUpdateGroup,
    onDeleteGroup,
}) => {
    const [newGroupName, setNewGroupName] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    // Edit Template State
    const [editingGroup, setEditingGroup] = useState<PlayerGroup | null>(null);
    const [editName, setEditName] = useState('');
    const [editPlayers, setEditPlayers] = useState<string[]>([]);
    const [newPlayerInput, setNewPlayerInput] = useState('');

    // Inline Deletion Confirmation State
    const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);

    const handleStartEdit = (group: PlayerGroup) => {
        Vibration.vibrate(15);
        setEditingGroup(group);
        setEditName(group.name);
        setEditPlayers([...group.players]);
        setNewPlayerInput('');
        setIsCreating(false);
        setDeletingGroupId(null);
    };

    const handleCancelEdit = () => {
        setEditingGroup(null);
        setEditName('');
        setEditPlayers([]);
        setNewPlayerInput('');
    };

    const handleSaveEdit = () => {
        if (!editingGroup) return;
        if (!editName.trim()) {
            Alert.alert('Falta el nombre', 'El nombre de la lista no puede estar vacío.');
            return;
        }

        const validPlayers = editPlayers.filter(p => p.trim().length > 0);
        if (validPlayers.length < 3) {
            Alert.alert('Faltan jugadores', 'La lista debe tener al menos 3 jugadores.');
            return;
        }

        Vibration.vibrate(20);
        const updated: PlayerGroup = {
            ...editingGroup,
            name: editName.trim(),
            players: validPlayers,
        };

        onUpdateGroup(updated);
        handleCancelEdit();
    };

    const handleAddPlayerToEdit = () => {
        const trimmed = newPlayerInput.trim();
        if (!trimmed) return;
        if (editPlayers.length >= 16) {
            Alert.alert('Límite alcanzado', 'Una lista puede tener un máximo de 16 jugadores.');
            return;
        }
        setEditPlayers([...editPlayers, trimmed]);
        setNewPlayerInput('');
    };

    const handleRemovePlayerFromEdit = (index: number) => {
        if (editPlayers.length <= 3) {
            Alert.alert('Mínimo requerido', 'La lista necesita al menos 3 jugadores.');
            return;
        }
        setEditPlayers(editPlayers.filter((_, i) => i !== index));
    };

    const handleEditPlayerName = (index: number, val: string) => {
        const next = [...editPlayers];
        next[index] = val;
        setEditPlayers(next);
    };

    const handleSyncCurrentToEdit = () => {
        const validCurrent = currentNames.filter(n => n.trim().length > 0);
        if (validCurrent.length >= 3) {
            setEditPlayers([...validCurrent]);
            Vibration.vibrate(15);
        } else {
            Alert.alert('Atención', 'Se necesitan al menos 3 nombres actuales válidos.');
        }
    };

    const handleSaveNew = () => {
        if (!newGroupName.trim()) {
            Alert.alert('Falta el nombre', 'Ingresa un nombre para identificar este grupo.');
            return;
        }
        onSaveGroup(newGroupName.trim());
        setNewGroupName('');
        setIsCreating(false);
    };

    const handleExecuteDelete = (groupId: string) => {
        Vibration.vibrate([0, 50, 50, 100]);
        onDeleteGroup(groupId);
        setDeletingGroupId(null);
        if (editingGroup?.id === groupId) {
            handleCancelEdit();
        }
    };

    const handleCloseModal = () => {
        handleCancelEdit();
        setIsCreating(false);
        setDeletingGroupId(null);
        onClose();
    };

    const confirmDelete = (group: PlayerGroup) => (
        <View style={styles.confirm}>
            <T>¿Eliminar "{group.name}"?</T>
            <View style={styles.line}>
                <Button small label="Conservar" tone="soft" style={styles.flex} onPress={() => setDeletingGroupId(null)} />
                <Button small label="Eliminar" tone="red" style={styles.flex} onPress={() => handleExecuteDelete(group.id)} />
            </View>
        </View>
    );

    if (editingGroup) {
        return (
            <Sheet visible={visible} title="Editar grupo" subtitle="De 3 a 16 jugadores" onClose={handleCloseModal}>
                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={styles.form}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.field}>
                        <T size={17}>Nombre del grupo</T>
                        <TextInput
                            style={styles.input}
                            value={editName}
                            onChangeText={setEditName}
                            placeholder="Nombre del grupo"
                            placeholderTextColor={palette.muted}
                            selectionColor={palette.red}
                            maxLength={30}
                            accessibilityLabel="Nombre del grupo"
                        />
                    </View>
                    <View style={styles.field}>
                        <T size={17}>Jugadores ({editPlayers.length})</T>
                        {editPlayers.map((player, index) => (
                            <View key={index} style={styles.line}>
                                <TextInput
                                    style={[styles.input, styles.flex]}
                                    value={player}
                                    onChangeText={text => handleEditPlayerName(index, text)}
                                    placeholder={`Jugador ${index + 1}`}
                                    placeholderTextColor={palette.muted}
                                    selectionColor={palette.red}
                                    maxLength={20}
                                    accessibilityLabel={`Nombre del jugador ${index + 1}`}
                                />
                                <IconButton
                                    icon="close"
                                    label={`Quitar a ${player || `jugador ${index + 1}`}`}
                                    background={palette.soft}
                                    color={palette.red}
                                    onPress={() => handleRemovePlayerFromEdit(index)}
                                />
                            </View>
                        ))}
                        <View style={styles.line}>
                            <TextInput
                                style={[styles.input, styles.flex]}
                                placeholder="Añadir jugador"
                                placeholderTextColor={palette.muted}
                                selectionColor={palette.red}
                                value={newPlayerInput}
                                onChangeText={setNewPlayerInput}
                                onSubmitEditing={handleAddPlayerToEdit}
                                returnKeyType="done"
                                maxLength={20}
                                accessibilityLabel="Nombre del jugador nuevo"
                            />
                            <IconButton
                                icon="add"
                                label="Añadir jugador"
                                disabled={!newPlayerInput.trim()}
                                onPress={handleAddPlayerToEdit}
                            />
                        </View>
                    </View>
                    <Button small label="Usar los nombres de esta partida" tone="soft" onPress={handleSyncCurrentToEdit} />
                    {deletingGroupId === editingGroup.id ? (
                        confirmDelete(editingGroup)
                    ) : (
                        <LinkButton label="Eliminar grupo" color={palette.red} onPress={() => setDeletingGroupId(editingGroup.id)} />
                    )}
                </ScrollView>
                <View style={[styles.line, styles.footer]}>
                    <Button small label="Cancelar" tone="soft" style={styles.cancel} onPress={handleCancelEdit} />
                    <Button label="Guardar" style={styles.save} onPress={handleSaveEdit} />
                </View>
            </Sheet>
        );
    }

    return (
        <Sheet visible={visible} title="Grupos guardados" subtitle="Para no escribir los nombres otra vez" onClose={handleCloseModal}>
            <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.form}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {isCreating ? (
                    <View style={styles.field}>
                        <T size={17}>¿Cómo se llama este grupo?</T>
                        <TextInput
                            style={styles.input}
                            placeholder="Ej. Amigos, Familia"
                            placeholderTextColor={palette.muted}
                            selectionColor={palette.red}
                            value={newGroupName}
                            onChangeText={setNewGroupName}
                            onSubmitEditing={handleSaveNew}
                            returnKeyType="done"
                            maxLength={30}
                            autoFocus
                            accessibilityLabel="Nombre del grupo"
                        />
                        <View style={styles.line}>
                            <Button small label="Cancelar" tone="soft" style={styles.flex} onPress={() => setIsCreating(false)} />
                            <Button small label="Guardar" style={styles.flex} onPress={handleSaveNew} />
                        </View>
                    </View>
                ) : (
                    <Button label="Guardar este grupo" tone="red" onPress={() => setIsCreating(true)} />
                )}

                {savedGroups.length === 0 && !isCreating ? (
                    <T kind="medium" color={palette.muted} center style={styles.empty}>
                        Aquí aparecerán los grupos que guardes.
                    </T>
                ) : null}

                {savedGroups.map(group => (
                    <View key={group.id} style={styles.group}>
                        <View style={styles.groupTitle}>
                            <T kind="display" size={20} style={styles.flex} numberOfLines={2}>{group.name}</T>
                            <T kind="medium" size={15}>{group.players.length} jugadores</T>
                        </View>
                        <T kind="medium" size={15} color={palette.muted} numberOfLines={2} style={styles.names}>
                            {group.players.join(', ')}
                        </T>
                        {deletingGroupId === group.id ? (
                            confirmDelete(group)
                        ) : (
                            <View style={styles.line}>
                                <Button
                                    small
                                    label="Usar"
                                    style={styles.flex}
                                    onPress={() => {
                                        Vibration.vibrate(20);
                                        onSelectGroup(group);
                                        handleCloseModal();
                                    }}
                                />
                                <Button small label="Editar" tone="soft" style={styles.flex} onPress={() => handleStartEdit(group)} />
                                <IconButton
                                    icon="trash-outline"
                                    label={`Eliminar ${group.name}`}
                                    background={palette.soft}
                                    color={palette.red}
                                    onPress={() => setDeletingGroupId(group.id)}
                                />
                            </View>
                        )}
                    </View>
                ))}
            </ScrollView>
        </Sheet>
    );
};

const styles = StyleSheet.create({
    flex: { flex: 1 },
    form: { gap: 20, paddingBottom: 20 },
    field: { gap: 10 },
    line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    input: {
        minHeight: 52,
        borderRadius: 12,
        backgroundColor: palette.soft,
        paddingHorizontal: 16,
        fontFamily: fonts.bold,
        fontSize: 16,
        color: palette.navy,
    },
    empty: { paddingVertical: 32 },
    group: { gap: 10, paddingTop: 16, borderTopWidth: 2, borderTopColor: palette.line },
    groupTitle: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
    names: { lineHeight: 21 },
    confirm: { gap: 10 },
    footer: { paddingTop: 10 },
    cancel: { flex: 1, minHeight: 60, borderRadius: 14 },
    save: { flex: 1.5 },
});
