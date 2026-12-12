import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator } from 'expo-image-manipulator';

import { USER_AGENT } from '../api/request';
import { is_glass_url, parse_glass_page, shared_files_to_assets, shared_url } from './models/sharedContent';

export async function import_share(share_intent) {
  const files = shared_files_to_assets(share_intent?.files);

  if (files.length > 0) {
    return { assets: await Promise.all(files.map(import_file)), text: '' };
  }

  const url = shared_url(share_intent);

  if (!url) {
    throw new Error('Sunlit can only post photos and videos.');
  }

  if (is_glass_url(url)) {
    return import_glass_page(url);
  }

  return { assets: [await download_image(url)], text: '' };
}

async function import_glass_page(url) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });

  if (!response.ok) {
    throw new Error('Could not open that Glass photo.');
  }

  const page = parse_glass_page(await response.text(), url);

  if (!page.image_url) {
    throw new Error('Could not find a photo on that Glass page.');
  }

  return { assets: [await download_image(page.image_url)], text: page.description };
}

function share_directory() {
  const directory = new Directory(Paths.cache, 'shared', Crypto.randomUUID());
  directory.create({ intermediates: true });
  return directory;
}

async function import_file(asset) {
  const source = new File(asset.uri);
  const file = new File(share_directory(), source.name);
  await source.copy(file);
  return measure_image({ ...asset, uri: file.uri });
}

async function download_image(url) {
  const file = await File.downloadFileAsync(url, share_directory(), { headers: { 'User-Agent': USER_AGENT } });

  try {
    return await measure_image({ kind: 'image', uri: file.uri, width: 0, height: 0, mime: null });
  } catch (error) {
    file.delete();
    throw new Error('That link is not a photo Sunlit can post.');
  }
}

async function measure_image(asset) {
  if (asset.kind !== 'image' || (asset.width > 0 && asset.height > 0)) {
    return asset;
  }

  const image = await ImageManipulator.manipulate(asset.uri).renderAsync();
  return { ...asset, width: image.width, height: image.height };
}
