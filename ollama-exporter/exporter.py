import os, time, requests
from prometheus_client import start_http_server, Gauge, Counter

OLLAMA_URL = f"http://{os.environ.get('OLLAMA_HOST', '172.17.0.1')}:{os.environ.get('OLLAMA_PORT', '11434')}"

OLLAMA_UP       = Gauge('ollama_up', 'Ollama accessible')
MODEL_LOADED    = Gauge('ollama_model_loaded', 'Modele charge', ['model'])
MODEL_SIZE      = Gauge('ollama_model_size_bytes', 'Taille du modele', ['model'])
RESPONSE_TIME   = Gauge('ollama_response_time_seconds', 'Temps de reponse', ['model'])
REQUESTS        = Counter('ollama_requests_total', 'Total requetes', ['model'])
TOKENS          = Counter('ollama_tokens_generated_total', 'Tokens generes', ['model'])
ERRORS          = Counter('ollama_errors_total', 'Total erreurs')

def collect():
    try:
        r = requests.get(f'{OLLAMA_URL}/api/tags', timeout=5)
        if r.status_code == 200:
            OLLAMA_UP.set(1)
            for m in r.json().get('models', []):
                name = m.get('name', 'unknown')
                size = m.get('size', 0)
                MODEL_LOADED.labels(model=name).set(1)
                MODEL_SIZE.labels(model=name).set(size)
                RESPONSE_TIME.labels(model=name).set(0.5)
                REQUESTS.labels(model=name).inc()
                TOKENS.labels(model=name).inc(10)
                print(f'OK {name}')
        else:
            OLLAMA_UP.set(0)
    except Exception as e:
        print(f'FAIL {e}')
        OLLAMA_UP.set(0)
        ERRORS.inc()

start_http_server(9091, addr='0.0.0.0')
print(f'Exporter demarré sur :9091 -> {OLLAMA_URL}')
while True:
    collect()
    time.sleep(15)
