import { test } from 'node:test';
import assert from 'node:assert/strict';
import loader from './image-loader.ts';

const base = 'https://res.cloudinary.com/demo/image/upload';

test('adds resize and format params to Cloudinary URLs', () => {
	assert.equal(
		loader({ src: `${base}/v1/a/b.png`, width: 640 }),
		`${base}/f_auto,c_limit,w_640,q_auto/v1/a/b.png`
	);
});

test('passes through everything else', () => {
	for (const src of ['/logo.svg', 'blob:http://x/1', 'data:image/png;base64,AA', 'https://gymatlasstorage.blob.core.windows.net/a.jpeg'])
		assert.equal(loader({ src, width: 96 }), src);
});
