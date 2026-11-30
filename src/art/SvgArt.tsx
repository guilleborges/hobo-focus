// Draws one SVG string. All provisional art goes through here.
// - Android / iOS: react-native-svg <SvgXml> (SvgXml memoizes its parse on the xml string, so each string is parsed once).
// - Web (preview only): a single <Image> with a data URI. react-native-svg on web makes one DOM node
//   per shape, which is far too slow for whole scenes, and it also mixes up clip-path ids between drawings.

import React, { memo, useMemo } from 'react';
import { Image, Platform } from 'react-native';
import { SvgXml } from 'react-native-svg';

type Props = {
  xml: string;
  width: number;
  height: number;
};

const NativeSvg = memo(function NativeSvg({ xml, width, height }: Props) {
  return <SvgXml xml={xml} width={width} height={height} />;
});

const WebSvg = memo(function WebSvg({ xml, width, height }: Props) {
  const source = useMemo(() => ({ uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}` }), [xml]);
  return <Image source={source} style={{ width, height }} resizeMode="contain" />;
});

export const SvgArt = Platform.OS === 'web' ? WebSvg : NativeSvg;
