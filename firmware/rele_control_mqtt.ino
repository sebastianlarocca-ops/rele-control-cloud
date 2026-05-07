#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>

// ── WiFi credentials ─────────────────────────────────────────────────────────
const char* WIFI_SSID     = "Casa";
const char* WIFI_PASSWORD = "santi2016";

// ── MQTT broker credentials (HiveMQ Cloud) ───────────────────────────────────
// Replace with your actual values from the HiveMQ dashboard
const char* MQTT_HOST = "b35ed37f198540b28a1e6aecfe27f9c7.s1.eu.hivemq.cloud";
const int   MQTT_PORT = 8883;
const char* MQTT_USER = "SebasLarocca";
const char* MQTT_PASS = "SanMa2026!";

// A unique ID for this device on the broker — change if you have multiple boards
const char* MQTT_CLIENT_ID = "esp8266-relay-01";

// ── MQTT topics ───────────────────────────────────────────────────────────────
const char* TOPIC_LAMP  = "home/lamp";
const char* TOPIC_MOTOR = "home/motor";

// ── Relay pins ────────────────────────────────────────────────────────────────
const int RELAY_LAMP  = D1;
const int RELAY_MOTOR = D2;

// ── Globals ───────────────────────────────────────────────────────────────────
// WiFiClientSecure handles the TLS encryption required by HiveMQ Cloud (port 8883)
WiFiClientSecure wifiClient;
PubSubClient     mqttClient(wifiClient);

// ── MQTT message handler ──────────────────────────────────────────────────────
// Called automatically by PubSubClient whenever a message arrives on a subscribed topic.
void onMessage(char* topic, byte* payload, unsigned int length) {
  // Convert payload bytes to a String
  String message;
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }

  Serial.print("Message on [");
  Serial.print(topic);
  Serial.print("]: ");
  Serial.println(message);

  if (String(topic) == TOPIC_LAMP) {
    digitalWrite(RELAY_LAMP, message == "ON" ? HIGH : LOW);
  }

  if (String(topic) == TOPIC_MOTOR) {
    digitalWrite(RELAY_MOTOR, message == "ON" ? HIGH : LOW);
  }
}

// ── WiFi connection ───────────────────────────────────────────────────────────
void connectWifi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("WiFi connected. IP: ");
  Serial.println(WiFi.localIP());
}

// ── MQTT connection ───────────────────────────────────────────────────────────
void connectMqtt() {
  while (!mqttClient.connected()) {
    Serial.print("Connecting to MQTT broker...");
    if (mqttClient.connect(MQTT_CLIENT_ID, MQTT_USER, MQTT_PASS)) {
      Serial.println(" connected");
      // Subscribe to both topics after every (re)connect
      mqttClient.subscribe(TOPIC_LAMP);
      mqttClient.subscribe(TOPIC_MOTOR);
      Serial.println("Subscribed to home/lamp and home/motor");
    } else {
      Serial.print(" failed, rc=");
      Serial.print(mqttClient.state());
      Serial.println(". Retrying in 5s...");
      delay(5000);
    }
  }
}

// ── Setup ─────────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(9600);

  pinMode(RELAY_LAMP,  OUTPUT);
  pinMode(RELAY_MOTOR, OUTPUT);
  digitalWrite(RELAY_LAMP,  LOW);
  digitalWrite(RELAY_MOTOR, LOW);

  connectWifi();

  // Skip TLS certificate verification.
  // Acceptable for a home project — for production you'd load the CA cert.
  wifiClient.setInsecure();

  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setCallback(onMessage);

  connectMqtt();
}

// ── Loop ──────────────────────────────────────────────────────────────────────
void loop() {
  // Reconnect if the broker connection dropped
  if (!mqttClient.connected()) {
    connectMqtt();
  }
  // Let PubSubClient process incoming messages and maintain the connection
  mqttClient.loop();
}
