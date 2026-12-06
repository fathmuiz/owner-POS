import { StyleSheet, View } from 'react-native';

export default function PaymentSuccessIllustration() {
  return (
    <View accessibilityElementsHidden style={styles.outerHalo}>
      <View style={styles.middleHalo}>
        <View style={styles.scene}>
          <View style={styles.sceneHorizon} />
          <View style={styles.sceneHill} />
          <View style={styles.sceneSun} />
          <View style={styles.phone}>
            <View style={styles.phoneSpeaker} />
            <View style={styles.checkBadge}>
              <View style={styles.checkShort} />
              <View style={styles.checkLong} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerHalo: {
    width: 156,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 78,
    backgroundColor: '#F3F7FB',
  },
  middleHalo: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 60,
    backgroundColor: '#F6F3E6',
  },
  scene: {
    width: 92,
    height: 92,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderRadius: 46,
    backgroundColor: '#FFCE3F',
  },
  sceneHorizon: {
    position: 'absolute',
    left: -10,
    bottom: 20,
    width: 112,
    height: 1,
    backgroundColor: '#FFE98E',
    transform: [{ rotate: '-5deg' }],
  },
  sceneHill: {
    position: 'absolute',
    left: -5,
    bottom: 10,
    width: 46,
    height: 20,
    borderTopWidth: 1,
    borderColor: '#FFE98E',
    transform: [{ rotate: '11deg' }],
  },
  sceneSun: {
    position: 'absolute',
    top: 16,
    right: 14,
    width: 11,
    height: 11,
    borderWidth: 1,
    borderColor: '#FFE98E',
    borderRadius: 6,
  },
  phone: {
    zIndex: 1,
    width: 42,
    height: 70,
    alignItems: 'center',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  phoneSpeaker: {
    width: 14,
    height: 3,
    marginTop: 4,
    borderRadius: 2,
    backgroundColor: '#F0F0F0',
  },
  checkBadge: {
    position: 'absolute',
    top: 15,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: '#FFCE3F',
  },
  checkShort: {
    position: 'absolute',
    left: 5,
    top: 11,
    width: 6,
    height: 3,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
  },
  checkLong: {
    position: 'absolute',
    left: 8,
    top: 9,
    width: 10,
    height: 3,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '-45deg' }],
  },
});
