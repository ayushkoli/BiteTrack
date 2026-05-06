from flask import Flask, request, jsonify
from flask_cors import CORS
import tensorflow as tf
import numpy as np
from PIL import Image, UnidentifiedImageError
import io
import keras
from keras import layers
import base64

app = Flask(__name__)
CORS(app)

# ── Patch Dense to ignore quantization_config from older saved models ──
_original_dense_from_config = layers.Dense.from_config

@classmethod
def _patched_dense_from_config(cls, config):
    config.pop('quantization_config', None)
    return _original_dense_from_config.__func__(cls, config)

layers.Dense.from_config = _patched_dense_from_config
# ──────────────────────────────────────────────────────────────────────

model  = keras.models.load_model('food_classifier.keras')
LABELS = open('labels.txt').read().strip().split('\n')
print("✅ Model loaded. Labels:", LABELS)

def preprocess(image_bytes):
    img = Image.open(io.BytesIO(image_bytes)).convert('RGB').resize((224, 224))
    arr = np.array(img, dtype=np.float32) / 255.0
    return np.expand_dims(arr, axis=0)

@app.route('/predict', methods=['POST'])
def predict():
    image_bytes = b''
    if 'image' in request.files:
        image_bytes = request.files['image'].read()
    elif request.is_json:
        payload = request.get_json(silent=True) or {}
        image_base64 = payload.get('image_base64')
        if image_base64:
            if ',' in image_base64:
                image_base64 = image_base64.split(',', 1)[1]
            image_bytes = base64.b64decode(image_base64)
    else:
        image_base64 = request.form.get('image_base64')
        if image_base64:
            if ',' in image_base64:
                image_base64 = image_base64.split(',', 1)[1]
            image_bytes = base64.b64decode(image_base64)

    if not image_bytes:
        return jsonify({'error': 'No image uploaded'}), 400

    try:
        input_tensor = preprocess(image_bytes)
    except UnidentifiedImageError:
        return jsonify({'error': 'Invalid image file'}), 400
    except Exception:
        return jsonify({'error': 'Failed to process image'}), 400

    predictions  = model.predict(input_tensor)[0]

    top3_idx = np.argsort(predictions)[::-1][:3]
    results  = [
        {'label': LABELS[i], 'confidence': round(float(predictions[i]) * 100, 2)}
        for i in top3_idx
    ]

    return jsonify({
        'prediction': LABELS[np.argmax(predictions)],
        'confidence': round(float(np.max(predictions)) * 100, 2),
        'top3': results
    })

@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'labels': LABELS})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)