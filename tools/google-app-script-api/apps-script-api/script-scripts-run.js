import { getAuthHeaders } from '../../../lib/oauth-helper.js';
import { logger } from '../../../lib/logger.js';

/**
 * Function to run a Google Apps Script.
 *
 * @param {Object} args - Arguments for the script execution.
 * @param {string} args.scriptId - The ID of the script to run.
 * @param {string} [args.fields] - Selector specifying which fields to include in a partial response.
 * @param {string} [args.alt='json'] - Data format for response.
 * @param {string} [args.key] - API key for the project.
 * @param {string} [args.access_token] - OAuth access token.
 * @param {string} [args.oauth_token] - OAuth 2.0 token for the current user.
 * @param {string} [args.quotaUser] - Available to use for quota purposes for server-side applications.
 * @param {boolean} [args.prettyPrint=true] - Returns response with indentations and line breaks.
 * @returns {Promise<Object>} - The result of the script execution.
 */
const executeFunction = async ({ scriptId, function: functionName, parameters = [], devMode = false, fields, alt = 'json', key, access_token, oauth_token, quotaUser, prettyPrint = true }) => {
  const baseUrl = 'https://script.googleapis.com';
  const url = new URL(`${baseUrl}/v1/scripts/${scriptId}:run`);
  
  // Только заданные параметры. URLSearchParams превращает undefined в строку
  // "undefined", и Google отвечал `API key not valid` на key=undefined —
  // при том, что авторизация идёт заголовком и ключ тут не нужен вовсе.
  // upload_protocol/uploadType из апстрима тоже убраны: scripts.run не загрузка.
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ fields, alt, key, access_token, oauth_token, quotaUser })) {
    if (v !== undefined && v !== null && v !== '') {
      params.set(k, String(v));
    }
  }
  params.set('prettyPrint', String(prettyPrint));

  url.search = params.toString();

  try {
    // Get OAuth headers
    const headers = await getAuthHeaders();
    headers['Content-Type'] = 'application/json';
    // Имя функции, аргументы и devMode Apps Script API принимает ТОЛЬКО в теле
    // запроса. Апстрим слал POST вообще без body, поэтому API не знал, что
    // выполнять, и запуск не работал ни разу.
    if (!functionName) {
      throw new Error('function is required: имя функции Apps Script для запуска');
    }

    const response = await fetch(url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        function: functionName,
        parameters,
        devMode
      })
    });

    // Check if the response was successful
    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Apps Script API ${response.status}: ${errorData}`);
    }

    const data = await response.json();

    // Исключение ВНУТРИ скрипта приезжает с HTTP 200 и полем error —
    // без этой ветки провал выглядел бы как успешный запуск.
    if (data.error) {
      const detail = data.error.details && data.error.details[0];
      return {
        error: true,
        message: detail
          ? `${detail.errorType || 'ScriptError'}: ${detail.errorMessage}`
          : JSON.stringify(data.error),
        scriptError: data.error
      };
    }

    return data;
  } catch (error) {
    const errorDetails = {
      message: error.message,
      stack: error.stack,
      scriptId,
      timestamp: new Date().toISOString(),
      errorType: error.name || 'Unknown'
    };

    logger.error('SCRIPT_RUN', 'Error running the script', errorDetails);
    
    console.error('❌ Error running the script:', errorDetails);
    
    // Return detailed error information for debugging
    return { 
      error: true,
      message: error.message,
      details: errorDetails,
      rawError: {
        name: error.name,
        stack: error.stack
      }
    };
  }
};

/**
 * Tool configuration for running Google Apps Script.
 * @type {Object}
 */
const apiTool = {
  function: executeFunction,
  definition: {
    type: 'function',
    function: {
      name: 'script_run',
      description: 'Run a Google Apps Script.',
      parameters: {
        type: 'object',
        properties: {
          scriptId: {
            type: 'string',
            description: 'The ID of the script to run.'
          },
          function: {
            type: 'string',
            description: 'Name of the Apps Script function to execute.'
          },
          parameters: {
            type: 'array',
            description: 'Arguments passed to the function, in order.',
            items: {}
          },
          devMode: {
            type: 'boolean',
            description: 'Run the latest saved code instead of the deployed version. Only the script owner may use it.'
          },
          fields: {
            type: 'string',
            description: 'Selector specifying which fields to include in a partial response.'
          },
          alt: {
            type: 'string',
            enum: ['json', 'xml'],
            description: 'Data format for response.'
          },
          key: {
            type: 'string',
            description: 'API key for the project.'
          },
          access_token: {
            type: 'string',
            description: 'OAuth access token.'
          },
          oauth_token: {
            type: 'string',
            description: 'OAuth 2.0 token for the current user.'
          },
          quotaUser: {
            type: 'string',
            description: 'Available to use for quota purposes for server-side applications.'
          },
          prettyPrint: {
            type: 'boolean',
            description: 'Returns response with indentations and line breaks.'
          }
        },
        required: ['scriptId', 'function']
      }
    }
  }
};

export { apiTool };