// Shared helper — connects to MQTT, publishes one message, then disconnects.
// Serverless functions are stateless so we open/close the connection per request.
const mqtt = require('mqtt');

module.exports = function publishCommand(topic, payload) {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(
      `mqtts://${process.env.MQTT_HOST}:${process.env.MQTT_PORT}`,
      {
        username: process.env.MQTT_USER,
        password: process.env.MQTT_PASS,
        connectTimeout: 5000,
      }
    );

    client.on('connect', () => {
      client.publish(topic, payload, { qos: 1 }, (err) => {
        client.end();
        if (err) reject(err);
        else resolve();
      });
    });

    client.on('error', (err) => {
      client.end();
      reject(err);
    });
  });
};
