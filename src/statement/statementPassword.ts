// The SBI statement PDF password lives in the phone's Keystore (expo-secure-store), entered once in Settings
// or on the import screen. It's built from personal details, so it's never in code, config or an update.
import * as SecureStore from 'expo-secure-store';

const KEY = 'sbi_statement_password';

export const getStatementPassword = () => SecureStore.getItemAsync(KEY);
export const setStatementPassword = (password: string) => SecureStore.setItemAsync(KEY, password.trim());
export const clearStatementPassword = () => SecureStore.deleteItemAsync(KEY);
