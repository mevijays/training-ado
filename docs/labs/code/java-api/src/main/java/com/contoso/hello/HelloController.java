package com.contoso.hello;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HelloController {

    private final String version;

    public HelloController(@Value("${app.version}") String version) {
        this.version = version;
    }

    @GetMapping("/api/hello")
    public Map<String, String> hello(@RequestParam(defaultValue = "world") String name) {
        String safeName = name.isBlank() ? "world" : name.strip();
        return Map.of("message", "Hello, " + safeName, "version", version);
    }
}
