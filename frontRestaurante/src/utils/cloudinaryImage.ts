const CLOUDINARY_HOST = /^https?:\/\/res\.cloudinary\.com\//i;
const OPTIMIZACION = 'f_auto,q_auto,w_500';

export const optimizarImagenCloudinary = (url?: string | null): string | undefined => {
    if (!url || !CLOUDINARY_HOST.test(url)) return url ?? undefined;

    const uploadMarker = '/upload/';
    const uploadIndex = url.indexOf(uploadMarker);
    if (uploadIndex === -1) return url;

    const path = url.slice(uploadIndex + uploadMarker.length);
    const primerSegmento = path.split('/')[0];
    const transformaciones = primerSegmento.split(',');
    const yaOptimizada =
        transformaciones.includes('f_auto') &&
        transformaciones.includes('q_auto') &&
        transformaciones.some((transformacion) => /^w_\d+$/.test(transformacion));

    if (yaOptimizada) return url;

    return `${url.slice(0, uploadIndex + uploadMarker.length)}${OPTIMIZACION}/${path}`;
};
