/**
 * @format
 */

import { registerRootComponent } from 'expo';
import { LogBox } from 'react-native';
import App from './App';

// Silence "ExpoKeepAwake.activate" rejections which are common on Android reloads
if (__DEV__) {
  LogBox.ignoreLogs(['ExpoKeepAwake.activate']);
  const originalHandler = global.onunhandledrejection;
  global.onunhandledrejection = (event) => {
    if (event && event.reason && String(event.reason).includes('ExpoKeepAwake.activate')) {
      return;
    }
    if (originalHandler) originalHandler(event);
  };
}

registerRootComponent(App);

