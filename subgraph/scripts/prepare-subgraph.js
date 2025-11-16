#!/usr/bin/env node

/**
 * Script to prepare subgraph.yaml from networks.json
 * Usage: node scripts/prepare-subgraph.js <network>
 * Example: node scripts/prepare-subgraph.js localhost
 */

const fs = require('fs');
const path = require('path');

const network = process.argv[2] || 'localhost';
const networksPath = path.join(__dirname, '..', 'networks.json');
const templatePath = path.join(__dirname, '..', 'mustache.yaml');
const outputPath = path.join(__dirname, '..', 'subgraph.yaml');

if (!fs.existsSync(networksPath)) {
  console.error(`Error: networks.json not found at ${networksPath}`);
  process.exit(1);
}

if (!fs.existsSync(templatePath)) {
  console.error(`Error: mustache.yaml template not found at ${templatePath}`);
  process.exit(1);
}

const networks = JSON.parse(fs.readFileSync(networksPath, 'utf8'));
const template = fs.readFileSync(templatePath, 'utf8');

if (!networks[network]) {
  console.error(`Error: Network "${network}" not found in networks.json`);
  console.error(`Available networks: ${Object.keys(networks).join(', ')}`);
  process.exit(1);
}

const config = networks[network];

// Replace template variables
let output = template
  .replace(/\{\{network\}\}/g, network)
  .replace(/\{\{Payment\.address\}\}/g, config.Payment.address)
  .replace(/\{\{Payment\.startBlock\}\}/g, config.Payment.startBlock.toString())
  .replace(/\{\{ReferrerRegistry\.address\}\}/g, config.ReferrerRegistry.address)
  .replace(/\{\{ReferrerRegistry\.startBlock\}\}/g, config.ReferrerRegistry.startBlock.toString());

fs.writeFileSync(outputPath, output);
console.log(`Generated subgraph.yaml for network: ${network}`);
console.log(`Payment: ${config.Payment.address} (startBlock: ${config.Payment.startBlock})`);
console.log(`ReferrerRegistry: ${config.ReferrerRegistry.address} (startBlock: ${config.ReferrerRegistry.startBlock})`);

