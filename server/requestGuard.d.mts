type Headers = Record<string, string | string[] | undefined>;

export declare function isJsonRequest(headers: Headers): boolean;
export declare function isSameOriginRequest(headers: Headers): boolean;
export declare function isVideoUploadRequest(headers: Headers): boolean;
