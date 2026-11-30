import { requireNativeModule } from 'expo';

type PdfTextNative = {
  /** Text of the PDF at `uri` (content:// or file://). Rejects with code WRONG_PASSWORD if the password is wrong. */
  extractText(uri: string, password: string): Promise<string>;
};

export default requireNativeModule<PdfTextNative>('PdfText');
