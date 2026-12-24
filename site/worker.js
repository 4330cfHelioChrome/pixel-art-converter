import { convert } from './pipeline.js';

onmessage = ({ data: { id, image, options } }) => {
  postMessage({ id, image: convert(image, options) });
};
