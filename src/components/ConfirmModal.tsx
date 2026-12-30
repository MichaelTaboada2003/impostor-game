import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './icons';
import { colors, gradients } from '../styles/colors';

export interface ConfirmAction {
    label: string;
    tone: 'primary' | 'danger';
    icon?: React.ComponentProps<typeof Ionicons>['name'];
    onPress: () => void;
}

interface ConfirmModalProps {
    visible: boolean;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    title: string;
    message: string;
    actions: ConfirmAction[];
    cancelLabel: string;
    onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
    visible,
    icon,
    title,
    message,
    actions,
    cancelLabel,
    onCancel,
}) => (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
        <View style={styles.overlay}>
            <View style={styles.box} accessibilityViewIsModal>
                <LinearGradient colors={gradients.sheetGlass} style={styles.content}>
                    <View style={styles.iconCircle}>
                        <Ionicons name={icon} size={30} color={colors.impostor} />
                    </View>
                    <Text style={styles.title} accessibilityRole="header">
                        {title}
                    </Text>
                    <Text style={styles.message}>{message}</Text>

                    {actions.map(action => {
                        const isPrimary = action.tone === 'primary';
                        return (
                            <TouchableOpacity
                                key={action.label}
                                style={[styles.button, isPrimary ? styles.primary : styles.danger]}
                                onPress={action.onPress}
                                activeOpacity={0.8}
                                accessibilityRole="button"
                            >
                                {action.icon ? (
                                    <Ionicons
                                        name={action.icon}
                                        size={18}
                                        color={isPrimary ? '#FFFFFF' : colors.impostorLight}
                                    />
                                ) : null}
                                <Text style={[styles.buttonText, !isPrimary && styles.dangerText]}>
                                    {action.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}

                    <TouchableOpacity style={styles.cancel} onPress={onCancel} accessibilityRole="button">
                        <Text style={styles.cancelText}>{cancelLabel}</Text>
                    </TouchableOpacity>
                </LinearGradient>
            </View>
        </View>
    </Modal>
);

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.88)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    box: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.borderLight,
    },
    content: {
        padding: 24,
        alignItems: 'center',
    },
    iconCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: 'rgba(255, 42, 85, 0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 14,
    },
    title: {
        fontSize: 20,
        fontWeight: '900',
        color: colors.textPrimary,
        textAlign: 'center',
        marginBottom: 8,
    },
    message: {
        fontSize: 14,
        lineHeight: 20,
        color: colors.textSecondary,
        textAlign: 'center',
        marginBottom: 20,
    },
    button: {
        width: '100%',
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 16,
        borderRadius: 14,
        marginBottom: 10,
    },
    primary: {
        backgroundColor: colors.primary,
    },
    danger: {
        backgroundColor: 'rgba(255, 42, 85, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(255, 42, 85, 0.4)',
    },
    buttonText: {
        fontSize: 15,
        fontWeight: '900',
        color: '#FFFFFF',
    },
    dangerText: {
        color: colors.impostorLight,
    },
    cancel: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    cancelText: {
        color: colors.textSecondary,
        fontWeight: '700',
        fontSize: 14,
    },
});
