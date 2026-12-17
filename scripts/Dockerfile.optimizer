FROM docker.io/library/python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
RUN pip install --no-cache-dir ortools==9.15.6755
COPY solve_ortools.py optimizer_http.py ./
USER 65534:65534
EXPOSE 8080
CMD ["python", "optimizer_http.py"]
