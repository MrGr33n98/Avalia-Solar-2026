# frozen_string_literal: true

require 'json'
require 'strscan'

module MissionControl
  # Strict JSON object parser that rejects duplicate keys, oversized payloads,
  # deep nesting, and unexpected control characters.
  class SafeJsonParser
    class Invalid < StandardError; end

    MAX_BYTES = 16_384
    MAX_DEPTH = 3
    STRING_RE = /"(?:[^"\\\x00-\x1f]|\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4}))*"/
    NUMBER_RE = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/
    WS_RE = /[ \t\r\n]*/

    def self.parse_object(raw)
      raise Invalid unless raw.is_a?(String) && raw.valid_encoding? && raw.bytesize <= MAX_BYTES

      scanner = StringScanner.new(raw)
      scanner.skip(WS_RE)
      value = parse_value(scanner, 1)
      scanner.skip(WS_RE)
      raise Invalid unless scanner.eos? && value.is_a?(Hash)

      value
    rescue JSON::ParserError
      raise Invalid
    end

    def self.parse_value(scanner, depth)
      raise Invalid if depth > MAX_DEPTH

      scanner.skip(WS_RE)
      if scanner.check(/\{/)
        parse_hash(scanner, depth)
      elsif scanner.check(/\[/)
        parse_array(scanner, depth)
      elsif (s = scanner.scan(STRING_RE))
        JSON.parse(s)
      elsif scanner.scan(/true/)
        true
      elsif scanner.scan(/false/)
        false
      elsif scanner.scan(/null/)
        nil
      elsif (n = scanner.scan(NUMBER_RE))
        n.include?('.') || n.include?('e') || n.include?('E') ? Float(n) : Integer(n, 10)
      else
        raise Invalid
      end
    end

    def self.parse_hash(scanner, depth)
      raise Invalid unless scanner.scan(/\{/)

      result = {}
      scanner.skip(WS_RE)
      return result if scanner.scan(/\}/)

      loop do
        scanner.skip(WS_RE)
        raw_key = scanner.scan(STRING_RE)
        raise Invalid unless raw_key

        key = JSON.parse(raw_key)
        raise Invalid if result.key?(key)

        scanner.skip(WS_RE)
        raise Invalid unless scanner.scan(/:/)

        result[key] = parse_value(scanner, depth + 1)
        scanner.skip(WS_RE)
        if scanner.scan(/\}/)
          break
        elsif scanner.scan(/,/)
          next
        else
          raise Invalid
        end
      end
      result
    end

    def self.parse_array(scanner, depth)
      raise Invalid unless scanner.scan(/\[/)

      result = []
      scanner.skip(WS_RE)
      return result if scanner.scan(/\]/)

      loop do
        result << parse_value(scanner, depth + 1)
        raise Invalid if result.length > 50

        scanner.skip(WS_RE)
        if scanner.scan(/\]/)
          break
        elsif scanner.scan(/,/)
          next
        else
          raise Invalid
        end
      end
      result
    end
  end
end

