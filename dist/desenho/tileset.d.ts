import type { Casa } from "../tipos";
/** Retângulo (em px) dentro da imagem do tileset. */
export type Recorte = {
    x: number;
    y: number;
    w: number;
    h: number;
};
/**
 * Como desenhar uma casa:
 * - `string`: cor CSS chapada;
 * - `Recorte`: um tile da imagem;
 * - `Recorte[]`: variações, escolhidas de forma determinística pela posição;
 * - `{ porMascara }`: encaixe pela máscara de 4 vizinhos da mesma letra
 *   (N=1, L=2, S=4, O=8; 0..15).
 */
export type EntradaCasa = Recorte | Recorte[] | {
    porMascara: Record<number, Recorte>;
} | string;
export type Tileset = {
    nome: string;
    /** Pixels do tile na imagem de origem. */
    tamanhoTile: number;
    /** Ausente = tileset só de cores. */
    imagem?: CanvasImageSource;
    casas: Partial<Record<Casa, EntradaCasa>>;
    portas: {
        aberta: Recorte | string;
        secreta: Recorte | string;
    };
    /** Tipo do objeto → recorte ou cor. */
    objetos: Record<string, Recorte | string>;
    objetoPadrao: Recorte | string;
};
export declare const BIT_N = 1;
export declare const BIT_L = 2;
export declare const BIT_S = 4;
export declare const BIT_O = 8;
