#!/usr/bin/env node

/**
 * Validate JSON examples against OpenAPI schemas.
 *
 * Reads components/schemas from openapi/swagger.yaml and validates
 * JSON files in openapi/examples/ against the appropriate schema based on filename.
 *
 * Filename patterns:
 *   - *obituary*, *death-notice*, *thanks-notice* → Obituary schema
 *   - *cancel-request*   → CancelRequest (inline schema)
 *   - *cancel-response*  → CancelResponse (inline schema)
 *   - *calendar*         → CalendarResponse (inline schema)
 *   - *customers*        → CustomersResponse (inline schema)
 *   - *prices*           → PricesResponse (inline schema)
 *
 * Environment variables:
 *   STRICT_EXAMPLES=1  - Fail on example validation errors (default: warn only)
 */

const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const YAML = require('yaml');

const SPEC_PATH = path.join(__dirname, '..', 'openapi', 'swagger.yaml');
const EXAMPLES_DIR = path.join(__dirname, '..', 'openapi', 'examples');
const STRICT_MODE = process.env.STRICT_EXAMPLES === '1';

/**
 * Convert OpenAPI 3.0 schema to JSON Schema draft-07 compatible format.
 */
function convertOpenApiToJsonSchema(schema, allSchemas) {
  if (!schema || typeof schema !== 'object') return schema;

  // Handle $ref
  if (schema.$ref) {
    const refPath = schema.$ref.replace('#/components/schemas/', '');
    const resolved = allSchemas[refPath];
    if (!resolved) {
      console.warn(`Warning: Could not resolve $ref: ${schema.$ref}`);
      return {};
    }
    return convertOpenApiToJsonSchema(resolved, allSchemas);
  }

  const converted = { ...schema };

  // Handle oneOf, anyOf, allOf
  ['oneOf', 'anyOf', 'allOf'].forEach(key => {
    if (Array.isArray(converted[key])) {
      converted[key] = converted[key].map(s => convertOpenApiToJsonSchema(s, allSchemas));
    }
  });

  // Handle nested objects
  if (converted.properties) {
    converted.properties = Object.fromEntries(
      Object.entries(converted.properties).map(([k, v]) => [
        k,
        convertOpenApiToJsonSchema(v, allSchemas)
      ])
    );
  }

  // Handle arrays
  if (converted.items) {
    converted.items = convertOpenApiToJsonSchema(converted.items, allSchemas);
  }

  // Handle additionalProperties
  if (typeof converted.additionalProperties === 'object') {
    converted.additionalProperties = convertOpenApiToJsonSchema(
      converted.additionalProperties,
      allSchemas
    );
  }

  // Remove OpenAPI-specific keywords not in JSON Schema
  delete converted.example;
  delete converted.xml;
  delete converted.externalDocs;
  delete converted.deprecated;

  // Handle nullable (OpenAPI 3.0) → convert to type array
  if (converted.nullable === true && converted.type) {
    converted.type = [converted.type, 'null'];
    delete converted.nullable;
  }

  return converted;
}

/**
 * Inline schemas for endpoints that don't have named component schemas.
 */
function getInlineSchemas() {
  return {
    CancelRequest: {
      type: 'object',
      required: ['scope'],
      additionalProperties: false,
      properties: {
        scope: {
          type: 'array',
          minItems: 1,
          uniqueItems: true,
          items: { type: 'string', enum: ['web', 'print'] }
        },
        print: {
          type: 'object',
          properties: {
            version: { type: 'integer' }
          }
        },
        reason: { type: 'string' },
        requested_by: { type: 'string' }
      }
    },
    CancelResponse: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        cancelled: { type: 'boolean' },
        killVersion: { type: ['integer', 'null'] },
        export: {
          type: ['object', 'null'],
          properties: {
            killFile: { type: 'string' }
          }
        }
      }
    },
    CalendarResponse: {
      type: 'object',
      properties: {
        meta: {
          type: 'object',
          properties: {
            count: { type: 'integer' },
            loadedAt: { type: 'string', format: 'date-time' }
          }
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              packetGroup: { type: 'string' },
              packetCode: { type: 'string' },
              packetName: { type: 'string' },
              pricelistCode: { type: 'string' },
              placementCode: { type: ['string', 'null'] },
              days: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    date: { type: 'string', format: 'date' },
                    isPrintDay: { type: 'boolean' }
                  }
                }
              }
            }
          }
        }
      }
    },
    CustomersResponse: {
      type: 'object',
      properties: {
        meta: {
          type: 'object',
          properties: {
            count: { type: 'integer' },
            loadedAt: { type: 'string', format: 'date-time' }
          }
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              CUSTOMERID: { type: 'integer' },
              CUSTOMERNAME: { type: 'string' },
              ORGANIZATIONNR: { type: 'string' },
              NOORDERCREATION: { type: 'boolean' }
            }
          }
        }
      }
    },
    PricesResponse: {
      type: 'object',
      properties: {
        meta: {
          type: 'object',
          properties: {
            count: { type: 'integer' },
            loadedAt: { type: 'string', format: 'date-time' }
          }
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              region: { type: 'string' },
              product_code: { type: 'string' },
              media_id: { type: 'integer' },
              newspaper_name: { type: 'string' },
              ad_cost_type: { type: 'string', enum: ['digital', 'print', 'production'] },
              ad_category: { type: 'string' },
              price: { type: ['number', 'null'] },
              price_calc: { type: 'string' },
              year: { type: 'integer' },
              booking_code: { type: ['string', 'null'] }
            }
          }
        }
      }
    }
  };
}

/**
 * Determine which schema to use based on filename.
 */
function getSchemaTypeForFile(fileName) {
  const lower = fileName.toLowerCase();
  
  if (lower.includes('cancel-request')) return 'CancelRequest';
  if (lower.includes('cancel-response')) return 'CancelResponse';
  if (lower.includes('calendar')) return 'CalendarResponse';
  if (lower.includes('customers')) return 'CustomersResponse';
  if (lower.includes('prices')) return 'PricesResponse';
  
  // Default to Obituary for obituary/death-notice/thanks-notice files
  if (lower.includes('obituary') || lower.includes('death-notice') || lower.includes('thanks-notice')) {
    return 'Obituary';
  }
  
  // Unknown pattern - skip validation with warning
  return null;
}

async function main() {
  console.log('🔍 Validating JSON examples against OpenAPI schema...\n');

  // Read and parse OpenAPI spec
  let spec;
  try {
    const specContent = fs.readFileSync(SPEC_PATH, 'utf8');
    spec = YAML.parse(specContent);
  } catch (err) {
    console.error(`❌ Failed to read OpenAPI spec: ${err.message}`);
    process.exit(1);
  }

  const schemas = spec.components?.schemas;
  if (!schemas) {
    console.error('❌ No schemas found in components/schemas');
    process.exit(1);
  }

  // Set up AJV
  const ajv = new Ajv({
    allErrors: true,
    strict: false,
    allowUnionTypes: true
  });
  addFormats(ajv);

  // Prepare all schemas
  const inlineSchemas = getInlineSchemas();
  const validators = {};

  // Compile Obituary schema from OpenAPI spec
  const obituarySchema = convertOpenApiToJsonSchema(schemas.Obituary, schemas);
  obituarySchema.$schema = 'http://json-schema.org/draft-07/schema#';
  try {
    validators.Obituary = ajv.compile(obituarySchema);
  } catch (err) {
    console.error(`❌ Failed to compile Obituary schema: ${err.message}`);
    process.exit(1);
  }

  // Compile inline schemas
  for (const [name, schema] of Object.entries(inlineSchemas)) {
    schema.$schema = 'http://json-schema.org/draft-07/schema#';
    try {
      validators[name] = ajv.compile(schema);
    } catch (err) {
      console.error(`❌ Failed to compile ${name} schema: ${err.message}`);
      process.exit(1);
    }
  }

  // Find all JSON files in examples directory
  let exampleFiles;
  try {
    exampleFiles = fs
      .readdirSync(EXAMPLES_DIR)
      .filter(f => f.endsWith('.json'))
      .map(f => path.join(EXAMPLES_DIR, f));
  } catch (err) {
    console.error(`❌ Failed to read examples directory: ${err.message}`);
    process.exit(1);
  }

  if (exampleFiles.length === 0) {
    console.log('⚠️  No JSON examples found in openapi/examples/');
    process.exit(0);
  }

  let passed = 0;
  let failed = 0;
  const errors = [];

  for (const filePath of exampleFiles) {
    const fileName = path.basename(filePath);
    const schemaType = getSchemaTypeForFile(fileName);

    if (!schemaType) {
      console.log(`⚠️  ${fileName}: Unknown pattern, skipping`);
      continue;
    }

    const validate = validators[schemaType];
    if (!validate) {
      console.log(`⚠️  ${fileName}: No validator for ${schemaType}, skipping`);
      continue;
    }

    let data;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      data = JSON.parse(content);
    } catch (err) {
      console.log(`❌ ${fileName}: Invalid JSON - ${err.message}`);
      failed++;
      errors.push({ file: fileName, error: `Invalid JSON: ${err.message}` });
      continue;
    }

    const valid = validate(data);

    if (valid) {
      console.log(`✅ ${fileName} (${schemaType})`);
      passed++;
    } else {
      console.log(`❌ ${fileName} (${schemaType})`);
      const errorMessages = validate.errors.map(e => {
        const path = e.instancePath || '(root)';
        return `   → ${path}: ${e.message}`;
      });
      errorMessages.forEach(msg => console.log(msg));
      failed++;
      errors.push({ file: fileName, errors: validate.errors });
    }
  }

  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Results: ${passed} passed, ${failed} failed, ${exampleFiles.length} total`);

  if (failed > 0) {
    if (STRICT_MODE) {
      console.error('\n❌ Validation failed (STRICT_EXAMPLES=1)\n');
      process.exit(1);
    } else {
      console.log('\n⚠️  Some examples have validation issues (set STRICT_EXAMPLES=1 to enforce)\n');
      process.exit(0);
    }
  }

  console.log('\n✨ All examples are valid!\n');
}

main().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
