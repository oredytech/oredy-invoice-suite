import { supabase } from '@/integrations/supabase/client';
export const PRODUCT_IMAGE_MAX_BYTES = 1_000_000;
export const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export function validateProductImage(file: Pick<File, 'size' | 'type'>) {
  if (!PRODUCT_IMAGE_TYPES.includes(file.type)) return 'Choisissez une image JPEG, PNG ou WebP.';
  if (file.size > PRODUCT_IMAGE_MAX_BYTES) return 'L’image ne doit pas dépasser 1 Mo.';
  if (file.size === 0) return 'Cette image est vide.';
  return null;
}
export async function readProductImage(file: File): Promise<string> {
  const error = validateProductImage(file);
  if (error) throw new Error(error);
  const bitmap = await createImageBitmap(file);
  bitmap.close();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Image illisible'));
    reader.onerror = () => reject(new Error('Image illisible'));
    reader.readAsDataURL(file);
  });
}
export async function uploadProductImage(image: string | null | undefined, userId: string) {
  if (!image?.startsWith('data:')) return image || null;
  const blob = await (await fetch(image)).blob();
  const error = validateProductImage(blob);
  if (error) throw new Error(error);
  const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/png' ? 'png' : 'webp';
  const path = `${userId}/products/${crypto.randomUUID()}.${extension}`;
  const result = await supabase.storage.from('user-assets').upload(path, blob, { contentType: blob.type });
  if (result.error) throw result.error;
  return supabase.storage.from('user-assets').getPublicUrl(path).data.publicUrl;
}
