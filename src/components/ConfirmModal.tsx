import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Button, LinkButton, T } from './ui';
import { palette } from '../styles/theme';

export interface ConfirmAction {
    label: string;
    tone: 'primary' | 'danger';
    onPress: () => void;
}

interface ConfirmModalProps {
    visible: boolean;
    title: string;
    message: string;
    actions: ConfirmAction[];
    cancelLabel: string;
    onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
    visible,
    title,
    message,
    actions,
    cancelLabel,
    onCancel,
}) => (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
        <View style={styles.overlay}>
            <View style={styles.box} accessibilityViewIsModal>
                <T kind="display" size={24} center accessibilityRole="header">{title}</T>
                <T kind="medium" center style={styles.message}>{message}</T>
                {actions.map(action => (
                    <Button
                        key={action.label}
                        label={action.label}
                        tone={action.tone === 'primary' ? 'navy' : 'red'}
                        onPress={action.onPress}
                    />
                ))}
                <LinkButton label={cancelLabel} onPress={onCancel} color={palette.navy} />
            </View>
        </View>
    </Modal>
);

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(20, 33, 61, 0.78)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    box: {
        width: '100%',
        maxWidth: 360,
        backgroundColor: palette.paper,
        borderRadius: 22,
        paddingHorizontal: 20,
        paddingTop: 26,
        paddingBottom: 10,
        gap: 10,
    },
    message: { lineHeight: 23, marginBottom: 10 },
});
