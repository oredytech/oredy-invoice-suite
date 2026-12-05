import type { CSSProperties } from 'react';
import type { FreeTemplateElement } from '@/lib/freeTemplate';

export function freeElementStyle(element: FreeTemplateElement): CSSProperties {
  return {
    position: 'absolute',
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.width}%`,
    height: `${element.height}%`,
    transform: `rotate(${element.rotation}deg)`,
    transformOrigin: 'center',
    zIndex: element.zIndex,
    opacity: element.opacity / 100,
    color: element.color,
    backgroundColor: element.kind === 'items' || element.kind === 'line' ? 'transparent' : element.backgroundColor,
    border: element.kind === 'line' ? 'none' : `${element.borderWidth}px solid ${element.borderColor}`,
    borderTop: element.kind === 'line' ? `${Math.max(1, element.borderWidth || 2)}px solid ${element.borderColor === 'transparent' ? element.color : element.borderColor}` : undefined,
    borderRadius: element.borderRadius,
    fontSize: element.fontSize,
    fontWeight: element.fontWeight,
    fontStyle: element.fontStyle,
    textAlign: element.textAlign,
    lineHeight: 1.25,
    overflow: 'hidden',
  };
}
