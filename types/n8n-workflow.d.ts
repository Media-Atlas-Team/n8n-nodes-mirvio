declare module 'n8n-workflow' {
  export type NodeParameterValueType =
    | string
    | number
    | boolean
    | undefined
    | null
    | Record<string, unknown>
    | unknown[];

  export interface IDataObject {
    [key: string]: unknown;
  }

  export interface INodePropertyOptions {
    name: string;
    value: string | number | boolean;
    description?: string;
    action?: string;
  }

  export interface IDisplayOptions {
    show?: Record<string, Array<string | number | boolean>>;
    hide?: Record<string, Array<string | number | boolean>>;
  }

  export interface INodeProperties {
    displayName: string;
    name: string;
    type: string;
    default: NodeParameterValueType;
    required?: boolean;
    description?: string;
    placeholder?: string;
    noDataExpression?: boolean;
    options?: INodePropertyOptions[];
    displayOptions?: IDisplayOptions;
    typeOptions?: Record<string, unknown>;
  }

  export interface ICredentialTestRequest {
    request: {
      baseURL?: string;
      url: string;
      method?: string;
      headers?: Record<string, string>;
      body?: Record<string, unknown>;
    };
  }

  export interface ICredentialType {
    name: string;
    displayName: string;
    documentationUrl?: string;
    properties: INodeProperties[];
    test?: ICredentialTestRequest;
  }

  export interface INodeTypeDescription {
    displayName: string;
    name: string;
    icon?: string;
    group: string[];
    version: number;
    subtitle?: string;
    description: string;
    defaults: { name: string };
    inputs: string[];
    outputs: string[];
    credentials?: Array<{
      name: string;
      required?: boolean;
      displayOptions?: IDisplayOptions;
    }>;
    properties: INodeProperties[];
  }

  export interface INodeExecutionData {
    json: IDataObject;
    pairedItem?: { item: number };
  }

  export interface IExecuteFunctions {
    getInputData(): INodeExecutionData[];
    getNodeParameter(
      parameterName: string,
      itemIndex: number,
      fallbackValue?: unknown,
    ): unknown;
    getCredentials(type: string): Promise<IDataObject>;
    continueOnFail(): boolean;
  }

  export interface INodeType {
    description: INodeTypeDescription;
    execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]>;
  }
}
