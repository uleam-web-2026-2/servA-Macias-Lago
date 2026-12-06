FROM golang:1.23-alpine AS build
WORKDIR /app
COPY go.mod go.sum* ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /pagos-servicio .

FROM alpine:3.20
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=build /pagos-servicio /pagos-servicio
COPY esquema.sql /app/esquema.sql
EXPOSE 8081
ENTRYPOINT ["/pagos-servicio"]