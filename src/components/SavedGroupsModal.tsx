import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    TextInput,
    ScrollView,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Vibration,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './icons';
import { PlayerGroup } from '../types/game';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gradients } from '../styles/colors';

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
    const insets = useSafeAreaInsets();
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
            Alert.alert('Nombre Requerido', 'El nombre de la plantilla no puede estar vacío.');
            return;
        }

        const validPlayers = editPlayers.filter(p => p.trim().length > 0);
        if (validPlayers.length < 3) {
            Alert.alert('Jugadores Insuficientes', 'La plantilla debe tener al menos 3 jugadores.');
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
            Alert.alert('Límite alcanzado', 'Una plantilla puede tener un máximo de 16 jugadores.');
            return;
        }
        setEditPlayers([...editPlayers, trimmed]);
        setNewPlayerInput('');
    };

    const handleRemovePlayerFromEdit = (index: number) => {
        if (editPlayers.length <= 3) {
            Alert.alert('Mínimo requerido', 'La plantilla necesita al menos 3 jugadores.');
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
            Alert.alert('Nombre requerido', 'Ingresa un nombre para identificar este grupo.');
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

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={handleCloseModal}
        >
            <KeyboardAvoidingView
                style={styles.modalOverlay}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <View style={styles.modalCard}>
                    <LinearGradient
                        colors={gradients.sheetGlass}
                        style={[styles.modalGradient, { paddingBottom: 20 + insets.bottom }]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                    >
                        {/* Drag Handle */}
                        <View style={styles.handleContainer}>
                            <View style={styles.handle} />
                        </View>

                        {/* Header */}
                        <View style={styles.header}>
                            <View style={styles.headerTitleRow}>
                                <View style={styles.iconCircle}>
                                    <Ionicons
                                        name={editingGroup ? 'create-outline' : 'people-outline'}
                                        size={20}
                                        color={colors.primaryLight}
                                    />
                                </View>
                                <View>
                                    <Text style={styles.title}>
                                        {editingGroup ? 'Editar Plantilla' : 'Plantillas de Jugadores'}
                                    </Text>
                                    <Text style={styles.subtitle}>
                                        {editingGroup
                                            ? 'Modifica el nombre y los integrantes del grupo'
                                            : 'Carga, edita o guarda listas de jugadores'}
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity accessibilityRole="button" onPress={handleCloseModal} style={styles.closeBtn} hitSlop={8} accessibilityLabel="Cerrar" activeOpacity={0.7}>
                                <Ionicons name="close" size={20} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>

                        {/* ----------------- EDITING TEMPLATE VIEW ----------------- */}
                        {editingGroup ? (
                            <ScrollView
                                style={styles.editScroll}
                                contentContainerStyle={styles.editScrollContent}
                                showsVerticalScrollIndicator={false}
                                keyboardShouldPersistTaps="handled"
                            >
                                {/* Edit Template Title */}
                                <View style={styles.editSection}>
                                    <Text style={styles.fieldLabel}>Nombre de la Plantilla</Text>
                                    <View style={styles.editInputWrapper}>
                                        <TextInput
                                            style={styles.editTitleInput}
                                            value={editName}
                                            onChangeText={setEditName}
                                            placeholder="Nombre del grupo..."
                                            placeholderTextColor={colors.textMuted}
                                            maxLength={30}
                                        />
                                    </View>
                                </View>

                                {/* Sync current players shortcut */}
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    style={styles.syncBtn}
                                    onPress={handleSyncCurrentToEdit}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons name="refresh" size={14} color={colors.cyan} style={{ marginRight: 6 }} />
                                    <Text style={styles.syncBtnText}>
                                        Reemplazar con los nombres actuales de la partida
                                    </Text>
                                </TouchableOpacity>

                                {/* Players in template list */}
                                <View style={styles.editSection}>
                                    <View style={styles.playersListHeader}>
                                        <Text style={styles.fieldLabel}>
                                            Integrantes ({editPlayers.length})
                                        </Text>
                                        <Text style={styles.fieldSubLabel}>Mínimo 3 · Máximo 16</Text>
                                    </View>

                                    <View style={styles.editPlayersList}>
                                        {editPlayers.map((player, idx) => (
                                            <View key={idx} style={styles.editPlayerRow}>
                                                <View style={styles.editPlayerBadge}>
                                                    <Text style={styles.editPlayerNumber}>{idx + 1}</Text>
                                                </View>
                                                <TextInput
                                                    style={styles.editPlayerInput}
                                                    value={player}
                                                    onChangeText={(t) => handleEditPlayerName(idx, t)}
                                                    placeholder={`Jugador ${idx + 1}`}
                                                    placeholderTextColor={colors.textMuted}
                                                    maxLength={20}
                                                />
                                                <TouchableOpacity
                                                    accessibilityRole="button"
                                                    style={styles.removePlayerBtn}
                                                    onPress={() => handleRemovePlayerFromEdit(idx)}
                                                    accessibilityLabel={`Quitar a ${player || `jugador ${idx + 1}`}`}
                                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                >
                                                    <Ionicons name="close-circle" size={20} color={colors.impostor} />
                                                </TouchableOpacity>
                                            </View>
                                        ))}
                                    </View>

                                    {/* Add New Player to template row */}
                                    <View style={styles.addPlayerRow}>
                                        <TextInput
                                            style={styles.addPlayerInput}
                                            placeholder="Agregar nuevo jugador..."
                                            placeholderTextColor={colors.textMuted}
                                            value={newPlayerInput}
                                            onChangeText={setNewPlayerInput}
                                            onSubmitEditing={handleAddPlayerToEdit}
                                            returnKeyType="done"
                                            maxLength={20}
                                        />
                                        <TouchableOpacity
                                            accessibilityRole="button"
                                            style={[
                                                styles.addPlayerBtn,
                                                !newPlayerInput.trim() && styles.addPlayerBtnDisabled,
                                            ]}
                                            onPress={handleAddPlayerToEdit}
                                            disabled={!newPlayerInput.trim()}
                                            activeOpacity={0.8}
                                        >
                                            <Ionicons name="add" size={20} color="#FFFFFF" />
                                            <Text style={styles.addPlayerBtnText}>Añadir</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {/* Delete from Edit Screen Confirmation */}
                                {deletingGroupId === editingGroup.id ? (
                                    <View style={styles.confirmDeleteCard}>
                                        <Text style={styles.confirmDeleteText}>
                                            ¿Seguro que deseas eliminar permanentemente esta plantilla?
                                        </Text>
                                        <View style={styles.confirmDeleteBtnsRow}>
                                            <TouchableOpacity
                                                accessibilityRole="button"
                                                style={styles.cancelDeleteBtn}
                                                onPress={() => setDeletingGroupId(null)}
                                            >
                                                <Text style={styles.cancelDeleteText}>Cancelar</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                accessibilityRole="button"
                                                style={styles.actionDeleteBtn}
                                                onPress={() => handleExecuteDelete(editingGroup.id)}
                                            >
                                                <Text style={styles.actionDeleteText}>Sí, Eliminar</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                ) : (
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        style={styles.deleteInEditBtn}
                                        onPress={() => setDeletingGroupId(editingGroup.id)}
                                        activeOpacity={0.8}
                                    >
                                        <Ionicons name="trash-outline" size={16} color={colors.impostor} style={{ marginRight: 6 }} />
                                        <Text style={styles.deleteInEditText}>Eliminar esta Plantilla</Text>
                                    </TouchableOpacity>
                                )}

                                {/* Edit Actions Bottom */}
                                <View style={styles.editActionRow}>
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        style={styles.cancelEditBtn}
                                        onPress={handleCancelEdit}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={styles.cancelEditBtnText}>Cancelar</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        style={styles.saveEditBtn}
                                        onPress={handleSaveEdit}
                                        activeOpacity={0.85}
                                    >
                                        <LinearGradient
                                            colors={['#00B894', '#00F59B']}
                                            style={styles.saveEditGradient}
                                        >
                                            <Ionicons name="checkmark" size={18} color="#07080C" style={{ marginRight: 6 }} />
                                            <Text style={styles.saveEditBtnText}>Guardar Cambios</Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>
                        ) : (
                            /* ----------------- TEMPLATES LIST VIEW ----------------- */
                            <>
                                {/* Save Current Group Trigger / Form */}
                                {isCreating ? (
                                    <View style={styles.createBox}>
                                        <Text style={styles.createLabel}>Nombre para el grupo actual:</Text>
                                        <View style={styles.createInputRow}>
                                            <TextInput
                                                style={styles.createInput}
                                                placeholder="Ej. Amigos de Fiesta, Familia..."
                                                placeholderTextColor={colors.textMuted}
                                                value={newGroupName}
                                                onChangeText={setNewGroupName}
                                            onSubmitEditing={handleSaveNew}
                                            returnKeyType="done"
                                            maxLength={30}
                                                autoFocus
                                            />
                                            <TouchableOpacity accessibilityRole="button" style={styles.saveBtn} onPress={handleSaveNew} activeOpacity={0.8}>
                                                <Text style={styles.saveBtnText}>Guardar</Text>
                                            </TouchableOpacity>
                                        </View>
                                        <TouchableOpacity accessibilityRole="button" onPress={() => setIsCreating(false)} style={styles.cancelLink}>
                                            <Text style={styles.cancelLinkText}>Cancelar</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        style={styles.saveCurrentTrigger}
                                        onPress={() => setIsCreating(true)}
                                        activeOpacity={0.8}
                                    >
                                        <LinearGradient
                                            colors={['rgba(121, 82, 255, 0.2)', 'rgba(121, 82, 255, 0.05)']}
                                            style={styles.saveCurrentGradient}
                                        >
                                            <View style={styles.saveIconBox}>
                                                <Ionicons name="bookmark-outline" size={18} color={colors.primaryLight} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.saveCurrentTitle}>Guardar grupo actual como plantilla</Text>
                                                <Text style={styles.saveCurrentSubtitle} numberOfLines={1}>
                                                    {currentNames.join(' · ')}
                                                </Text>
                                            </View>
                                            <Ionicons name="add-circle-outline" size={22} color={colors.primaryLight} />
                                        </LinearGradient>
                                    </TouchableOpacity>
                                )}

                                {/* Groups List */}
                                <ScrollView
                                    style={styles.groupsList}
                                keyboardShouldPersistTaps="handled"
                                    contentContainerStyle={styles.groupsListContent}
                                    showsVerticalScrollIndicator={false}
                                >
                                    <Text style={styles.listLabel}>Tus Plantillas:</Text>
                                    {savedGroups.length === 0 ? (
                                        <View style={styles.emptyContainer}>
                                            <Ionicons name="folder-open-outline" size={36} color={colors.textDisabled} />
                                            <Text style={styles.emptyText}>Guarda el grupo actual y no tendrás que escribir los nombres otra vez.</Text>
                                        </View>
                                    ) : (
                                        savedGroups.map(group => {
                                            const isConfirmingDelete = deletingGroupId === group.id;

                                            return (
                                                <View key={group.id} style={styles.groupCard}>
                                                    <LinearGradient
                                                        colors={gradients.cardGlass}
                                                        style={styles.groupGradient}
                                                    >
                                                        {/* Card Header with Name & Count */}
                                                        <View style={styles.groupHeader}>
                                                            <Text style={styles.groupName}>{group.name}</Text>
                                                            <View style={styles.groupBadge}>
                                                                <Text style={styles.groupBadgeText}>
                                                                    {group.players.length} jugadores
                                                                </Text>
                                                            </View>
                                                        </View>

                                                        {/* Player chips preview */}
                                                        <Text style={styles.groupPlayersPreview} numberOfLines={2}>
                                                            {group.players.join(' · ')}
                                                        </Text>

                                                        {/* Inline Delete Confirmation Mode */}
                                                        {isConfirmingDelete ? (
                                                            <View style={styles.cardDeleteConfirmBox}>
                                                                <Text style={styles.cardDeleteConfirmTitle}>
                                                                    ¿Eliminar "{group.name}"?
                                                                </Text>
                                                                <View style={styles.cardDeleteBtnsRow}>
                                                                    <TouchableOpacity
                                                                        accessibilityRole="button"
                                                                        style={styles.cancelDeleteSmallBtn}
                                                                        onPress={() => setDeletingGroupId(null)}
                                                                        activeOpacity={0.7}
                                                                    >
                                                                        <Text style={styles.cancelDeleteSmallText}>Cancelar</Text>
                                                                    </TouchableOpacity>
                                                                    <TouchableOpacity
                                                                        accessibilityRole="button"
                                                                        style={styles.confirmDeleteSmallBtn}
                                                                        onPress={() => handleExecuteDelete(group.id)}
                                                                        activeOpacity={0.8}
                                                                    >
                                                                        <Text style={styles.confirmDeleteSmallText}>Eliminar</Text>
                                                                    </TouchableOpacity>
                                                                </View>
                                                            </View>
                                                        ) : (
                                                            /* Standard Actions: Load, Edit, Delete */
                                                            <View style={styles.groupActions}>
                                                                <TouchableOpacity
                                                                    accessibilityRole="button"
                                                                    style={styles.loadActionBtn}
                                                                    onPress={() => {
                                                                        Vibration.vibrate(20);
                                                                        onSelectGroup(group);
                                                                        onClose();
                                                                    }}
                                                                    activeOpacity={0.8}
                                                                >
                                                                    <LinearGradient
                                                                        colors={['#7952FF', '#9D7DFF']}
                                                                        style={styles.loadActionGradient}
                                                                    >
                                                                        <Ionicons name="play" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                                                                        <Text style={styles.loadActionText}>Cargar</Text>
                                                                    </LinearGradient>
                                                                </TouchableOpacity>

                                                                <View style={styles.groupTools}>
                                                                    <TouchableOpacity
                                                                        accessibilityRole="button"
                                                                        style={styles.editGroupBtn}
                                                                        onPress={() => handleStartEdit(group)}
                                                                        activeOpacity={0.7}
                                                                    >
                                                                        <Ionicons name="create-outline" size={15} color={colors.cyan} />
                                                                        <Text style={styles.editGroupBtnText}>Editar</Text>
                                                                    </TouchableOpacity>

                                                                    <TouchableOpacity
                                                                        accessibilityRole="button"
                                                                        style={styles.deleteGroupBtn}
                                                                        onPress={() => setDeletingGroupId(group.id)}
                                                                        activeOpacity={0.7}
                                                                    >
                                                                        <Ionicons name="trash-outline" size={15} color={colors.impostor} />
                                                                        <Text style={styles.deleteGroupBtnText}>Borrar</Text>
                                                                    </TouchableOpacity>
                                                                </View>
                                                            </View>
                                                        )}
                                                    </LinearGradient>
                                                </View>
                                            );
                                        })
                                    )}
                                </ScrollView>
                            </>
                        )}
                    </LinearGradient>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        justifyContent: 'flex-end',
    },
    modalCard: {
        height: '86%',
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    modalGradient: {
        flex: 1,
        paddingHorizontal: 20,
        paddingBottom: 20,
    },
    handleContainer: {
        alignItems: 'center',
        paddingTop: 10,
        paddingBottom: 8,
    },
    handle: {
        width: 38,
        height: 4,
        borderRadius: 2,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    headerTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    iconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: colors.bgGlassHover,
        justifyContent: 'center',
        alignItems: 'center',
    },
    title: {
        fontSize: 18,
        fontWeight: '900',
        color: colors.textPrimary,
    },
    subtitle: {
        fontSize: 12,
        color: colors.textMuted,
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.bgGlassHover,
        justifyContent: 'center',
        alignItems: 'center',
    },
    saveCurrentTrigger: {
        borderRadius: 16,
        overflow: 'hidden',
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    saveCurrentGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        gap: 12,
    },
    saveIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: colors.bgGlassHover,
        justifyContent: 'center',
        alignItems: 'center',
    },
    saveCurrentTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    saveCurrentSubtitle: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 2,
    },
    createBox: {
        backgroundColor: colors.bgElevated,
        borderRadius: 16,
        padding: 14,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.primary,
    },
    createLabel: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 8,
    },
    createInputRow: {
        flexDirection: 'row',
        gap: 8,
    },
    createInput: {
        flex: 1,
        height: 44,
        backgroundColor: colors.bgDeep,
        borderRadius: 12,
        paddingHorizontal: 12,
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '600',
    },
    saveBtn: {
        backgroundColor: colors.primary,
        paddingHorizontal: 16,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    saveBtnText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 13,
    },
    cancelLink: {
        alignSelf: 'center',
        marginTop: 8,
    },
    cancelLinkText: {
        color: colors.textMuted,
        fontSize: 12,
    },
    groupsList: {
        flex: 1,
    },
    groupsListContent: {
        paddingBottom: 20,
    },
    listLabel: {
        fontSize: 12,
        fontWeight: '800',
        color: colors.textMuted,
        marginBottom: 10,
        textTransform: 'uppercase',
        letterSpacing: 0.8,
    },
    emptyContainer: {
        alignItems: 'center',
        paddingVertical: 30,
        gap: 8,
    },
    emptyText: {
        textAlign: 'center',
        color: colors.textMuted,
        fontSize: 13,
    },
    groupCard: {
        borderRadius: 16,
        overflow: 'hidden',
        marginBottom: 10,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    groupGradient: {
        padding: 14,
    },
    groupHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    groupName: {
        flex: 1,
        marginRight: 8,
        fontSize: 16,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    groupBadge: {
        backgroundColor: 'rgba(0, 240, 255, 0.15)',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    groupBadgeText: {
        fontSize: 12,
        color: colors.cyan,
        fontWeight: '800',
    },
    groupPlayersPreview: {
        fontSize: 12,
        color: colors.textSecondary,
        lineHeight: 16,
    },
    groupActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 12,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },
    loadActionBtn: {
        borderRadius: 10,
        overflow: 'hidden',
    },
    loadActionGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 8,
    },
    loadActionText: {
        fontSize: 12,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    groupTools: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    editGroupBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgGlassHover,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 8,
        gap: 4,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    editGroupBtnText: {
        color: colors.cyan,
        fontSize: 12,
        fontWeight: '700',
    },
    deleteGroupBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 42, 85, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 8,
        gap: 4,
        borderWidth: 1,
        borderColor: 'rgba(255, 42, 85, 0.3)',
    },
    deleteGroupBtnText: {
        color: colors.impostor,
        fontSize: 12,
        fontWeight: '700',
    },
    cardDeleteConfirmBox: {
        marginTop: 12,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 42, 85, 0.3)',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    cardDeleteConfirmTitle: {
        fontSize: 12,
        fontWeight: '800',
        color: colors.impostor,
        flex: 1,
    },
    cardDeleteBtnsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    cancelDeleteSmallBtn: {
        backgroundColor: colors.bgGlassHover,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    cancelDeleteSmallText: {
        fontSize: 12,
        color: colors.textSecondary,
        fontWeight: '700',
    },
    confirmDeleteSmallBtn: {
        backgroundColor: colors.impostor,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    confirmDeleteSmallText: {
        fontSize: 12,
        color: '#FFFFFF',
        fontWeight: '800',
    },

    // Edit View Styles
    editScroll: {
        flex: 1,
    },
    editScrollContent: {
        paddingBottom: 24,
        gap: 16,
    },
    editSection: {
        backgroundColor: colors.bgCard,
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
    },
    fieldLabel: {
        fontSize: 13,
        fontWeight: '800',
        color: colors.textPrimary,
        marginBottom: 8,
    },
    fieldSubLabel: {
        fontSize: 12,
        color: colors.textMuted,
    },
    playersListHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    editInputWrapper: {
        backgroundColor: colors.bgDeep,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.borderLight,
        paddingHorizontal: 12,
    },
    editTitleInput: {
        height: 44,
        color: colors.textPrimary,
        fontSize: 15,
        fontWeight: '700',
    },
    syncBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 240, 255, 0.1)',
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.25)',
    },
    syncBtnText: {
        fontSize: 12,
        fontWeight: '700',
        color: colors.cyan,
    },
    editPlayersList: {
        gap: 6,
        marginBottom: 12,
    },
    editPlayerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgElevated,
        borderRadius: 12,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        gap: 8,
    },
    editPlayerBadge: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: colors.bgGlassHover,
        justifyContent: 'center',
        alignItems: 'center',
    },
    editPlayerNumber: {
        fontSize: 12,
        fontWeight: '800',
        color: colors.primaryLight,
    },
    editPlayerInput: {
        flex: 1,
        height: 38,
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '600',
    },
    removePlayerBtn: {
        padding: 4,
    },
    addPlayerRow: {
        flexDirection: 'row',
        gap: 8,
    },
    addPlayerInput: {
        flex: 1,
        height: 44,
        backgroundColor: colors.bgDeep,
        borderRadius: 12,
        paddingHorizontal: 12,
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '600',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    addPlayerBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.primary,
        paddingHorizontal: 14,
        borderRadius: 12,
        gap: 4,
    },
    addPlayerBtnDisabled: {
        opacity: 0.5,
    },
    addPlayerBtnText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 13,
    },
    deleteInEditBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 42, 85, 0.1)',
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: 'rgba(255, 42, 85, 0.3)',
    },
    deleteInEditText: {
        color: colors.impostor,
        fontSize: 13,
        fontWeight: '800',
    },
    confirmDeleteCard: {
        backgroundColor: 'rgba(255, 42, 85, 0.12)',
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.impostor,
        gap: 10,
    },
    confirmDeleteText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    confirmDeleteBtnsRow: {
        flexDirection: 'row',
        gap: 10,
    },
    cancelDeleteBtn: {
        flex: 1,
        backgroundColor: colors.bgGlassHover,
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    cancelDeleteText: {
        color: colors.textSecondary,
        fontWeight: '700',
        fontSize: 13,
    },
    actionDeleteBtn: {
        flex: 1,
        backgroundColor: colors.impostor,
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
    },
    actionDeleteText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 13,
    },
    editActionRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 6,
    },
    cancelEditBtn: {
        flex: 1,
        backgroundColor: colors.bgGlassHover,
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    cancelEditBtnText: {
        color: colors.textSecondary,
        fontWeight: '800',
        fontSize: 14,
    },
    saveEditBtn: {
        flex: 1.6,
        borderRadius: 14,
        overflow: 'hidden',
    },
    saveEditGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
    },
    saveEditBtnText: {
        color: '#07080C',
        fontWeight: '900',
        fontSize: 14,
    },
});
