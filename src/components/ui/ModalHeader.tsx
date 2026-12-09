import { View } from 'react-native';

import { CircleButton } from '@/components/ui/CircleButton';

type ModalHeaderProps = {
  onClose: () => void;
};

export function ModalHeader({ onClose }: ModalHeaderProps) {
  return (
    <View className="items-center">
      <View className="mb-3 h-1 w-10 rounded-full bg-ink-faint" />
      <View className="absolute right-0 top-0">
        <CircleButton icon="close" label="Cerrar" variant="ghost" size={44} onPress={onClose} />
      </View>
    </View>
  );
}
